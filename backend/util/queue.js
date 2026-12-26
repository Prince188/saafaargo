const mongoose = require("mongoose");
const logger = require("./logger");
const DeadLetterJob = require("../models/DeadLetterJob");
const { triggerAlert } = require("./alerting");

const MAX_CONCURRENCY = Number(process.env.QUEUE_CONCURRENCY) || 4;
const MAX_DLQ_MEMORY = 100;
const queue = [];
const handlers = new Map();
const dlqMemory = [];
let activeCount = 0;

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function registerJobHandler(name, handler) {
    handlers.set(name, handler);
}

async function moveToDeadLetterQueue(job, err) {
    const record = {
        jobName: job.name,
        payload: job.payload,
        errorMessage: err?.message || "Unknown job failure",
        errorStack: String(err?.stack || "").slice(0, 2000),
        attempts: job.maxAttempts,
        status: "failed",
        lastFailedAt: new Date(),
    };

    dlqMemory.unshift(record);
    if (dlqMemory.length > MAX_DLQ_MEMORY) dlqMemory.pop();

    triggerAlert("dead_letter_job", "high", `Background job "${job.name}" moved to Dead-Letter Queue`, {
        job: job.name,
        error: record.errorMessage,
    }).catch(() => {});

    if (mongoose.connection.readyState === 1) {
        try {
            await DeadLetterJob.create(record);
        } catch {
            // Ignore persistence errors in degraded DB state
        }
    }
}

async function runJob(job) {
    for (let attempt = 1; attempt <= job.maxAttempts; attempt += 1) {
        try {
            await job.handler(job.payload);
            return;
        } catch (err) {
            const isLast = attempt >= job.maxAttempts;
            logger.warn("Background job attempt failed", {
                job: job.name,
                attempt,
                maxAttempts: job.maxAttempts,
                willRetry: !isLast,
                error: err.message,
            });
            if (isLast) {
                logger.error("Background job exhausted retries", {
                    job: job.name,
                    error: err.message,
                });
                await moveToDeadLetterQueue(job, err);
                return;
            }
            await sleep(200 * Math.pow(3, attempt - 1));
        }
    }
}

function pump() {
    while (activeCount < MAX_CONCURRENCY && queue.length > 0) {
        const job = queue.shift();
        activeCount += 1;
        runJob(job)
            .catch(() => {})
            .finally(() => {
                activeCount -= 1;
                pump();
            });
    }
}

/**
 * Enqueue non-critical side effects (emails, push notifications, analytics).
 * Failed jobs after all retries are saved into the Dead-Letter Queue for inspection/replay.
 */
function enqueue(name, handler, payload, options = {}) {
    if (typeof handler === "function") {
        registerJobHandler(name, handler);
    }
    const resolvedHandler = typeof handler === "function" ? handler : handlers.get(name);
    if (!resolvedHandler) {
        throw new Error(`No job handler registered for "${name}"`);
    }

    queue.push({
        name,
        handler: resolvedHandler,
        payload,
        maxAttempts: options.maxAttempts ?? 3,
        enqueuedAt: Date.now(),
    });
    setImmediate(pump);
}

function getQueueStats() {
    return {
        pending: queue.length,
        active: activeCount,
        concurrency: MAX_CONCURRENCY,
        dlqBuffered: dlqMemory.length,
    };
}

function getDeadLetterMemory() {
    return [...dlqMemory];
}

module.exports = {
    enqueue,
    registerJobHandler,
    getQueueStats,
    getDeadLetterMemory,
};
