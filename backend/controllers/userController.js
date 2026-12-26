const User = require("../models/User");
const Ride = require("../models/Ride");
const Booking = require("../models/Booking");
const Report = require("../models/Report");
const { escapeRegex } = require("../middleware/sanitize");

// Parse the emergencyContacts form field. The app sends it as a JSON string
// inside the multipart profile update, so it needs JSON.parse() before saving.
function parseEmergencyContacts(value) {
    if (Array.isArray(value)) return value.slice(0, 2).map(normalizeContact);
    if (typeof value !== "string") return [];
    try {
        const arr = JSON.parse(value);
        if (!Array.isArray(arr)) return [];
        return arr.slice(0, 2).map(normalizeContact);
    } catch {
        return [];
    }
}

function normalizeContact(c) {
    if (!c || typeof c !== "object") return { name: "", phone: "" };
    return {
        name: typeof c.name === "string" ? c.name.slice(0, 100) : "",
        phone: typeof c.phone === "string" ? c.phone.slice(0, 20) : "",
    };
}

// Get logged-in user
exports.getMe = async (req, res) => {
    res.json({ user: req.user });
};

// Get single profile
exports.getProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select("-password");
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
};

// Update profile
exports.updateProfile = async (req, res) => {
    try {
        const { firstName, lastName, mobile, bio, removeProfilePic, emergencyContacts } = req.body;

        const updateData = {
            firstName,
            lastName,
            mobile,
            bio,
        };

        if (emergencyContacts !== undefined) {
            updateData.emergencyContacts = parseEmergencyContacts(emergencyContacts);
        }

        if (req.file) {
            updateData.profilePic = req.file.path;
        }

        if (removeProfilePic === "true") {
            updateData.profilePic = "";
        }

        const user = await User.findByIdAndUpdate(
            req.user.id,
            updateData,
            { new: true }
        ).select("-password");

        res.json(user);
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
};

// Remove profile pic
exports.removeProfilePic = async (req, res) => {
    try {
        const user = await User.findByIdAndUpdate(
            req.user.id,
            { profilePic: "" },
            { new: true }
        ).select("-password");

        res.json({ message: "Profile pic removed", user });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// Save / upsert a Firebase push notification token for the logged-in user
exports.saveDeviceToken = async (req, res) => {
    try {
        const { token } = req.body;

        if (!token || typeof token !== "string" || !token.trim()) {
            return res.status(400).json({ message: "Device token is required" });
        }

        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const trimmed = token.trim();
        const tokens = user.deviceToken || [];

        if (!tokens.includes(trimmed)) {
            tokens.push(trimmed);
            user.deviceToken = tokens.slice(-5); // keep at most the 5 most recent devices
            await user.save();
        }

        res.json({ success: true });
    } catch (err) {
        console.error("[saveDeviceToken] Error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// Get all users
exports.getAllUsers = async (req, res) => {
    try {
        let { page = 1, limit = 10, search = "" } = req.query;

        page = Math.max(1, parseInt(page) || 1);
        limit = Math.min(100, Math.max(1, parseInt(limit) || 10));

        const skip = (page - 1) * limit;
        const safeSearch = escapeRegex(String(search).trim());

        const query = safeSearch
            ? {
                  $or: [
                      { firstName: { $regex: safeSearch, $options: "i" } },
                      { lastName: { $regex: safeSearch, $options: "i" } },
                      { email: { $regex: safeSearch, $options: "i" } },
                      { role: { $regex: safeSearch, $options: "i" } },
                  ],
              }
            : {};

        const users = await User.find(query)
            .select("-password")
            .skip(skip)
            .limit(limit)
            .sort({ createdAt: -1 });

        const totalUsers = await User.countDocuments(query);

        const newThisMonth = await User.countDocuments({
            createdAt: {
                $gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1)
            }
        });

        res.json({
            users,
            totalPages: Math.ceil(totalUsers / limit),
            currentPage: page,
            totalUsers,
            newThisMonth,
        });
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
};

// Get user stats (bookings, rides, reports)
exports.getUserStats = async (req, res) => {
    try {
        const userId = req.params.id;

        const [
            totalBookings,
            cancelledBookings, completedBookings,
            cancelledRidesAsDriver, completedRidesAsDriver,
            totalReports
        ] = await Promise.all([
            Booking.countDocuments({ user: userId }),
            Booking.countDocuments({ user: userId, status: "cancelled" }),
            Booking.countDocuments({ user: userId, status: "completed" }),
            Ride.countDocuments({ user: userId, status: "cancelled" }),
            Ride.countDocuments({ user: userId, status: "completed" }),
            Report.countDocuments({ reportedUser: userId }),
        ]);

        res.json({
            totalBookings,
            totalCancelled: cancelledBookings + cancelledRidesAsDriver,
            totalCompleted: completedBookings + completedRidesAsDriver,
            totalReports,
        });
    } catch (err) {
        console.error("[getUserStats] Error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// BLOCK / UNBLOCK USER
exports.toggleBlockUser = async (req, res) => {
    try {
        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                message: "User not found",
            });
        }

        // prevent admin blocking himself
        if (user._id.toString() === req.user.id) {
            return res.status(400).json({
                message: "You cannot block yourself",
            });
        }

        user.status = user.status === "active" ? "block" : "active";

        await user.save();

        res.json({
            message:
                user.status === "block"
                    ? "User blocked successfully"
                    : "User unblocked successfully",
            user,
        });
    } catch (err) {
        res.status(500).json({
            message: "Server error",
        });
    }
};