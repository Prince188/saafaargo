const IdempotencyKey = require("../models/IdempotencyKey");
const cache = require("../util/cache");
const logger = require("../util/logger");

const TTL_SECONDS = 24 * 60 * 60;

/**
 * Ensures duplicate retries with the same `Idempotency-Key` header replay the
 * original response instead of double-creating bookings or rides.
 */
module.exports = function idempotencyMiddleware(req, res, next) {
    const rawKey = req.header("Idempotency-Key") || req.header("x-idempotency-key");
    if (!rawKey || typeof rawKey !== "string" || !rawKey.trim()) {
        return next();
    }

    const key = rawKey.trim().slice(0, 128);
    const scope = `${req.user?.id || req.ip}:${req.method}:${req.baseUrl}${req.path}`;
    const cacheKey = `idem:${scope}:${key}`;

    (async () => {
        try {
            const cached = await cache.getJson(cacheKey);
            if (cached) {
                if (cached.inProgress) {
                    return res.status(409).json({
                        success: false,
                        message: "A request with this Idempotency-Key is already in progress.",
                    });
                }
                res.setHeader("X-Idempotency-Replay", "true");
                return res.status(cached.statusCode || 200).json(cached.responseBody);
            }

            let dbRecord = null;
            try {
                dbRecord = await IdempotencyKey.findOne({ key, scope }).lean();
            } catch {
                // DB may be skipped in unit/mocked contexts
            }

            if (dbRecord) {
                if (dbRecord.inProgress) {
                    return res.status(409).json({
                        success: false,
                        message: "A request with this Idempotency-Key is already in progress.",
                    });
                }
                res.setHeader("X-Idempotency-Replay", "true");
                return res.status(dbRecord.statusCode || 200).json(dbRecord.responseBody);
            }

            await cache.setJson(cacheKey, { inProgress: true }, 60);
            try {
                await IdempotencyKey.create({
                    key,
                    scope,
                    inProgress: true,
                    expiresAt: new Date(Date.now() + TTL_SECONDS * 1000),
                });
            } catch {
                // Ignore unique clash or disconnected DB
            }

            const originalJson = res.json.bind(res);
            res.json = (body) => {
                const statusCode = res.statusCode || 200;
                const payload = { inProgress: false, statusCode, responseBody: body };
                cache.setJson(cacheKey, payload, TTL_SECONDS).catch(() => {});
                IdempotencyKey.updateOne(
                    { key, scope },
                    { $set: payload }
                ).catch(() => {});
                return originalJson(body);
            };

            next();
        } catch (err) {
            logger.warn("Idempotency middleware error", { error: err.message });
            next();
        }
    })();
};
