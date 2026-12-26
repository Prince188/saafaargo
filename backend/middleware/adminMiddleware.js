const User = require("../models/User");

module.exports = async (req, res, next) => {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const user = await User.findById(req.user.id).select("role status").lean();
        if (!user || user.status === "block" || user.role !== "admin") {
            return res.status(403).json({
                message: "Access denied. Admin only."
            });
        }

        req.user.role = user.role;
        next();
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};