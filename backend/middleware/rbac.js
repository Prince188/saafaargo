const User = require("../models/User");

const ROLE_PERMISSIONS = {
    user: new Set([
        "ride:read",
        "ride:book",
        "ride:create",
        "profile:manage",
        "rating:create",
        "report:create",
    ]),
    driver: new Set([
        "ride:read",
        "ride:book",
        "ride:create",
        "ride:manage",
        "booking:moderate",
        "profile:manage",
        "rating:create",
        "report:create",
    ]),
    admin: new Set(["*"]),
};

async function hydrateUserRole(req) {
    if (req.user?.role && req.user?.status) return req.user;
    if (!req.user?.id) return null;
    const dbUser = await User.findById(req.user.id)
        .select("role status driverVerified")
        .lean();
    if (!dbUser) return null;
    req.user.role = dbUser.role;
    req.user.status = dbUser.status;
    req.user.driverVerified = Boolean(dbUser.driverVerified);
    return req.user;
}

function requireRoles(...allowedRoles) {
    return async (req, res, next) => {
        try {
            const actor = await hydrateUserRole(req);
            if (!actor) {
                return res.status(401).json({ message: "Unauthorized" });
            }
            if (actor.status === "block") {
                return res.status(403).json({ message: "Account is blocked" });
            }
            if (!allowedRoles.includes(actor.role)) {
                return res.status(403).json({ message: "Access denied for your role" });
            }
            next();
        } catch (err) {
            return res.status(500).json({ message: err.message });
        }
    };
}

function requirePermission(permission) {
    return async (req, res, next) => {
        try {
            const actor = await hydrateUserRole(req);
            if (!actor) {
                return res.status(401).json({ message: "Unauthorized" });
            }
            if (actor.status === "block") {
                return res.status(403).json({ message: "Account is blocked" });
            }

            const effectiveRole =
                actor.role === "admin"
                    ? "admin"
                    : actor.driverVerified
                        ? "driver"
                        : actor.role || "user";
            const perms = ROLE_PERMISSIONS[effectiveRole] || ROLE_PERMISSIONS.user;

            if (!perms.has("*") && !perms.has(permission)) {
                return res.status(403).json({ message: `Missing permission: ${permission}` });
            }
            next();
        } catch (err) {
            return res.status(500).json({ message: err.message });
        }
    };
}

module.exports = {
    ROLE_PERMISSIONS,
    requireRoles,
    requirePermission,
};
