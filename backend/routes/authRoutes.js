const express = require("express");
const router = express.Router();

const { register, login, refreshToken, logout, sendOtp, checkEmail, changeEmail, forgotPasswordOtp, resetPassword } = require("../controllers/authController");

const authMiddleware = require("../middleware/authMiddleware");
const { authLimiter } = require("../middleware/rateLimiter");

const upload = require("../middleware/upload");

// Check if email is already registered
router.post("/check-email", authLimiter, checkEmail);

// Send OTP
router.post("/send-otp", authLimiter, sendOtp);

// Change logged-in user's email (after OTP verification)
router.post("/change-email", authMiddleware, authLimiter, changeEmail);

// Register
router.post(
    "/register",
    authLimiter,
    upload.single("profilePic"),
    register
);

// Login
router.post("/login", authLimiter, login);

// Rotate access + refresh token (with reuse detection)
router.post("/refresh", authLimiter, refreshToken);

// Logout (clears HttpOnly cookies & revokes token family)
router.post("/logout", logout);

// forgot password otp
router.post(
    "/forgot-password-otp",
    authLimiter,
    forgotPasswordOtp
);

// reset password
router.post(
    "/reset-password",
    authLimiter,
    resetPassword
);


module.exports = router;