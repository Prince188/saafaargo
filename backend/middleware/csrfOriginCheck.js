const { isOriginAllowed } = require("../config/cors");
const logger = require("../util/logger");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Enforces strict Origin / Referer validation on state-changing requests that
 * authenticate via cookies without an explicit Authorization Bearer token.
 */
module.exports = function csrfOriginCheck(req, res, next) {
    if (SAFE_METHODS.has(req.method)) return next();

    const hasBearer = Boolean(req.header("Authorization"));
    const hasAuthCookie = Boolean(req.cookies?.token || req.cookies?.refreshToken);

    // Only enforce browser origin check when cookie auth is active without a Bearer header
    if (!hasAuthCookie || hasBearer) {
        return next();
    }

    const origin = req.header("origin");
    const referer = req.header("referer");

    let candidateOrigin = origin;
    if (!candidateOrigin && referer) {
        try {
            candidateOrigin = new URL(referer).origin;
        } catch {
            candidateOrigin = "";
        }
    }

    if (!candidateOrigin || !isOriginAllowed(candidateOrigin)) {
        logger.warn("csrf_origin_blocked", {
            requestId: req.id,
            method: req.method,
            path: req.originalUrl,
            origin: candidateOrigin || "missing",
        });
        return res.status(403).json({
            success: false,
            message: "CSRF origin check failed",
        });
    }

    return next();
};
