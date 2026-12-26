const jwt = require("jsonwebtoken");

module.exports = (req, res, next) => {
    const authHeader = req.header("Authorization");
    const headerToken = authHeader
        ? (authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : authHeader)
        : null;
    const token = headerToken || req.cookies?.token;

    if (!token) {
        return res.status(401).json({ message: "No token" });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        req.user = {
            id: decoded.id || decoded._id,
            role: decoded.role,
        };

        next();
    } catch (err) {
        return res.status(401).json({ message: "Invalid token" });
    }
};