const logger = require("./logger");
const { triggerAlert } = require("./alerting");

const breakers = new Map();

/**
 * Wraps an async external call with a circuit breaker (CLOSED -> OPEN -> HALF_OPEN).
 * Prevents cascading latency when a third-party service (Resend, MSG91, FCM, Google) is down.
 */
function createCircuitBreaker(name, fn, options = {}) {
    const failureThreshold = options.failureThreshold ?? 5;
    const cooldownMs = options.cooldownMs ?? 30000;
    const timeoutMs = options.timeoutMs ?? 10000;

    const state = {
        name,
        status: "CLOSED",
        failures: 0,
        lastFailureAt: 0,
        nextTryAt: 0,
        totalSuccess: 0,
        totalFailures: 0,
        totalRejected: 0,
    };
    breakers.set(name, state);

    return async (...args) => {
        const now = Date.now();
        if (state.status === "OPEN") {
            if (now < state.nextTryAt) {
                state.totalRejected += 1;
                const err = new Error(`Circuit breaker "${name}" is OPEN`);
                err.code = "CIRCUIT_OPEN";
                throw err;
            }
            state.status = "HALF_OPEN";
        }

        let timer;
        try {
            const result = await Promise.race([
                fn(...args),
                new Promise((_, reject) => {
                    timer = setTimeout(() => {
                        const err = new Error(`Circuit breaker "${name}" timed out after ${timeoutMs}ms`);
                        err.code = "CIRCUIT_TIMEOUT";
                        reject(err);
                    }, timeoutMs);
                }),
            ]);
            clearTimeout(timer);

            state.failures = 0;
            state.status = "CLOSED";
            state.totalSuccess += 1;
            return result;
        } catch (err) {
            clearTimeout(timer);
            state.failures += 1;
            state.totalFailures += 1;
            state.lastFailureAt = Date.now();

            if (state.failures >= failureThreshold || state.status === "HALF_OPEN") {
                state.status = "OPEN";
                state.nextTryAt = Date.now() + cooldownMs;
                logger.warn("Circuit breaker tripped OPEN", {
                    breaker: name,
                    failures: state.failures,
                    cooldownMs,
                    error: err.message,
                });
                triggerAlert("circuit_breaker_open", "high", `Circuit breaker "${name}" opened`, {
                    breaker: name,
                    failures: state.failures,
                    error: err.message,
                }).catch(() => {});
            }
            throw err;
        }
    };
}

function getBreakerStates() {
    return Array.from(breakers.values()).map((b) => ({ ...b }));
}

module.exports = {
    createCircuitBreaker,
    getBreakerStates,
};
