const mongoose = require("mongoose");
const Notification = require("../models/Notification");

exports.getNotifications = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
        const cursor = req.query.cursor;
        const skip = cursor ? 0 : (page - 1) * limit;

        const filter = { user: req.user.id };
        if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
            filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
        }

        const [rows, unreadCount, total] = await Promise.all([
            Notification.find(filter)
                .sort({ _id: -1 })
                .skip(skip)
                .limit(limit + 1)
                .lean(),
            Notification.countDocuments({ user: req.user.id, read: false }),
            Notification.countDocuments({ user: req.user.id }),
        ]);

        const hasMore = rows.length > limit;
        const notifications = hasMore ? rows.slice(0, limit) : rows;
        const nextCursor = hasMore ? String(notifications[notifications.length - 1]._id) : null;

        res.json({
            notifications,
            unreadCount,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
                nextCursor,
                hasMore,
            },
        });
    } catch (err) {
        console.error("[getNotifications] Error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

exports.markAsRead = async (req, res) => {
    try {
        await Notification.findOneAndUpdate(
            { _id: req.params.id, user: req.user.id },
            { read: true }
        );
        res.json({ success: true });
    } catch (err) {
        console.error("[markAsRead] Error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

exports.markAllAsRead = async (req, res) => {
    try {
        await Notification.updateMany(
            { user: req.user.id, read: false },
            { read: true }
        );
        res.json({ success: true });
    } catch (err) {
        console.error("[markAllAsRead] Error:", err);
        res.status(500).json({ message: "Server error" });
    }
};