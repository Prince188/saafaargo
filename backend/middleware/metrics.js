const logger = require("../util/logger");
const { triggerAlert } = require("../util/alerting");

const WINDOW_SIZE = 2000;
const SLOW_THRESHOLD_MS = Number(process.env.SLOW_REQUEST_MS) || 1000;
const ALERT_P95_THRESHOLD_MS = Number(process.env.ALERT_P95_THRESHOLD_MS) || 1500;

const durations = [];
const routeStats = new Map();
let totalRequests = 0;
let totalErrors = 0;

function percentile(sorted, p) {
    if (sorted.length === 0) return 0;
    const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
    return Math.round(sorted[idx] * 100) / 100;
}

function recordDuration(key, durationMs, statusCode) {
    totalRequests += 1;
    if (statusCode >= 500) totalErrors += 1;

    durations.push(durationMs);
    if (durations.length > WINDOW_SIZE) durations.shift();

    let stat = routeStats.get(key);
    if (!stat) {
        stat = { count: 0, errors: 0, samples: [] };
        routeStats.set(key, stat);
    }
    stat.count += 1;
    if (statusCode >= 500) stat.errors += 1;
    stat.samples.push(durationMs);
    if (stat.samples.length > 200) stat.samples.shift();
}

function metricsMiddleware(req, res, next) {
    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
        const routePath = req.route?.path
            ? `${req.baseUrl || ""}${req.route.path}`
            : (req.originalUrl || req.url).split("?")[0];
        const key = `${req.method} ${routePath}`;

        recordDuration(key, durationMs, res.statusCode);

        if (durationMs >= SLOW_THRESHOLD_MS) {
            logger.warn("slow_request", {
                requestId: req.id,
                route: key,
                durationMs: Math.round(durationMs * 100) / 100,
                status: res.statusCode,
            });
        }

        if (durations.length >= 20) {
            const sorted = [...durations].sort((a, b) => a - b);
            const currentP95 = percentile(sorted, 95);
            if (currentP95 > ALERT_P95_THRESHOLD_MS) {
                triggerAlert("p95_latency_spike", "high", `Global p95 latency (${currentP95}ms) exceeded ${ALERT_P95_THRESHOLD_MS}ms`, {
                    p95Ms: currentP95,
                    thresholdMs: ALERT_P95_THRESHOLD_MS,
                    route: key,
                }).catch(() => {});
            }
        }
    });

    next();
}

function getMetricsSnapshot() {
    const sorted = [...durations].sort((a, b) => a - b);
    const routes = {};
    for (const [key, stat] of routeStats.entries()) {
        const s = [...stat.samples].sort((a, b) => a - b);
        routes[key] = {
            count: stat.count,
            errors: stat.errors,
            p50Ms: percentile(s, 50),
            p95Ms: percentile(s, 95),
            p99Ms: percentile(s, 99),
        };
    }

    return {
        uptimeSeconds: Math.round(process.uptime()),
        totalRequests,
        totalErrors,
        windowSize: sorted.length,
        latencyMs: {
            p50: percentile(sorted, 50),
            p95: percentile(sorted, 95),
            p99: percentile(sorted, 99),
        },
        routes,
    };
}

module.exports = {
    metricsMiddleware,
    getMetricsSnapshot,
};
