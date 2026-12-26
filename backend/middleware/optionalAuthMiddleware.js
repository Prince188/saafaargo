const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
    try {
        const authHeader = req.header("Authorization");
        const headerToken = authHeader
            ? (authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : authHeader)
            : null;
        const token = headerToken || req.cookies?.token;

        if (!token || token === "null" || token === "undefined") {
            return next();
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = {
            id: decoded.id || decoded._id,
            ...decoded
        };
    } catch (err) {
        // Soft fail: public routes continue without req.user
        req.user = null;
    }

    next();
};
