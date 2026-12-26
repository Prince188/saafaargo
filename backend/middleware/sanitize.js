const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeInPlace(value) {
    if (!value || typeof value !== "object") return;

    if (Array.isArray(value)) {
        for (const item of value) {
            sanitizeInPlace(item);
        }
        return;
    }

    for (const key of Object.keys(value)) {
        if (BLOCKED_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
            delete value[key];
            continue;
        }
        sanitizeInPlace(value[key]);
    }
}

/**
 * Express-5-compatible NoSQL & prototype-pollution sanitizer.
 * Mutates req.body, req.query, and req.params in place without reassigning read-only getters.
 */
function sanitizeMiddleware(req, _res, next) {
    if (req.body) sanitizeInPlace(req.body);
    if (req.query) sanitizeInPlace(req.query);
    if (req.params) sanitizeInPlace(req.params);
    next();
}

function escapeRegex(input) {
    return String(input || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = {
    sanitizeMiddleware,
    sanitizeInPlace,
    escapeRegex,
};
