const Redis = require("ioredis");
const logger = require("./logger");

const MAX_MEMORY_ENTRIES = 500;
const memoryStore = new Map();

let redisClient = null;
let redisReady = false;

if (process.env.REDIS_URL) {
    redisClient = new Redis(process.env.REDIS_URL, {
        lazyConnect: true,
        maxRetriesPerRequest: 2,
        connectTimeout: 5000,
        retryStrategy(times) {
            if (times > 5) return null;
            return Math.min(times * 250, 2000);
        },
    });

    redisClient.on("ready", () => {
        redisReady = true;
        logger.info("Redis cache connected");
    });

    redisClient.on("error", (err) => {
        redisReady = false;
        logger.warn("Redis cache error; using in-memory fallback", { error: err.message });
    });

    redisClient.on("close", () => {
        redisReady = false;
    });

    redisClient.connect().catch((err) => {
        logger.warn("Redis initial connect failed; using in-memory fallback", { error: err.message });
    });
}

function pruneMemory() {
    const now = Date.now();
    for (const [k, entry] of memoryStore.entries()) {
        if (entry.expiresAt <= now) memoryStore.delete(k);
    }
    while (memoryStore.size >= MAX_MEMORY_ENTRIES) {
        const oldestKey = memoryStore.keys().next().value;
        if (oldestKey === undefined) break;
        memoryStore.delete(oldestKey);
    }
}

async function getJson(key) {
    if (redisClient && redisReady) {
        try {
            const raw = await redisClient.get(key);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            logger.warn("Redis GET failed", { key, error: err.message });
        }
    }

    const entry = memoryStore.get(key);
    if (!entry) return null;
    if (entry.expiresAt <= Date.now()) {
        memoryStore.delete(key);
        return null;
    }
    return entry.value;
}

async function setJson(key, value, ttlSeconds = 60) {
    const ttl = Math.max(1, Number(ttlSeconds) || 60);
    if (redisClient && redisReady) {
        try {
            await redisClient.set(key, JSON.stringify(value), "EX", ttl);
            return true;
        } catch (err) {
            logger.warn("Redis SET failed", { key, error: err.message });
        }
    }

    pruneMemory();
    memoryStore.set(key, {
        value,
        expiresAt: Date.now() + ttl * 1000,
    });
    return true;
}

async function del(key) {
    memoryStore.delete(key);
    if (redisClient && redisReady) {
        try {
            await redisClient.del(key);
        } catch (err) {
            logger.warn("Redis DEL failed", { key, error: err.message });
        }
    }
}

async function delPrefix(prefix) {
    for (const key of memoryStore.keys()) {
        if (key.startsWith(prefix)) memoryStore.delete(key);
    }
    if (redisClient && redisReady) {
        try {
            let cursor = "0";
            do {
                const [nextCursor, keys] = await redisClient.scan(cursor, "MATCH", `${prefix}*`, "COUNT", 100);
                cursor = nextCursor;
                if (keys.length > 0) {
                    await redisClient.del(...keys);
                }
            } while (cursor !== "0");
        } catch (err) {
            logger.warn("Redis delPrefix failed", { prefix, error: err.message });
        }
    }
}

function getStatus() {
    return {
        backend: redisClient && redisReady ? "redis" : "memory-fallback",
        redisConfigured: Boolean(process.env.REDIS_URL),
        redisReady,
        memoryKeys: memoryStore.size,
    };
}

module.exports = {
    getJson,
    setJson,
    del,
    delPrefix,
    getStatus,
};
