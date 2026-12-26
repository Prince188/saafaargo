const logger = require("../util/logger");

module.exports = function apiTimeout(timeoutMs = Number(process.env.API_TIMEOUT_MS) || 25000) {
    return (req, res, next) => {
        let finished = false;
        const timer = setTimeout(() => {
            if (finished || res.headersSent) return;
            logger.warn("api_timeout", {
                requestId: req.id,
                method: req.method,
                path: req.originalUrl,
                timeoutMs,
            });
            res.status(504).json({
                success: false,
                message: "Request timed out. Please try again.",
                requestId: req.id,
            });
        }, timeoutMs);

        const cleanup = () => {
            finished = true;
            clearTimeout(timer);
        };

        res.on("finish", cleanup);
        res.on("close", cleanup);
        next();
    };
};
