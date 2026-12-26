const crypto = require("crypto");
const logger = require("../util/logger");

module.exports = function requestTracer(req, res, next) {
    const incoming = req.headers["x-request-id"];
    const requestId =
        typeof incoming === "string" && incoming.trim() && incoming.length <= 128
            ? incoming.trim()
            : crypto.randomUUID();

    req.id = requestId;
    res.setHeader("X-Request-Id", requestId);

    const start = process.hrtime.bigint();

    res.on("finish", () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
        logger.info("http_request", {
            requestId,
            method: req.method,
            path: req.originalUrl,
            status: res.statusCode,
            durationMs: Math.round(durationMs * 100) / 100,
            userId: req.user?.id || null,
            ip: req.ip,
        });
    });

    next();
};
