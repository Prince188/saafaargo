const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const {
    getProfile,
    updateProfile,
    removeProfilePic,
    getMe,
    getAllUsers,
    getUserStats,
    toggleBlockUser,
    saveDeviceToken,
} = require("../controllers/userController");

const upload = require("../middleware/upload");

router.get("/", authMiddleware, adminMiddleware, getAllUsers);

router.get("/profile", authMiddleware, getProfile);

router.get("/me", authMiddleware, getMe);

router.put(
    "/profile",
    authMiddleware,
    upload.single("profilePic"),
    updateProfile
);

router.put("/remove-profile-pic", authMiddleware, removeProfilePic);

router.put("/me/device-token", authMiddleware, saveDeviceToken);

// BLOCK / UNBLOCK USER
router.put("/block/:id", authMiddleware, adminMiddleware, toggleBlockUser);

// USER STATS
router.get("/:id/stats", authMiddleware, getUserStats);

module.exports = router;