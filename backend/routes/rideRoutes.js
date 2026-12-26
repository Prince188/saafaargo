const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const optionalAuthMiddleware = require("../middleware/optionalAuthMiddleware");
const { bookingLimiter } = require("../middleware/rateLimiter");
const idempotency = require("../middleware/idempotency");
const { requirePermission } = require("../middleware/rbac");
const {
    createRide,
    getRides,
    getMyRides,
    getTodayRides,
    getRideById,
    bookRide,
    deleteRide,
    getAllRides,
    editRide,
    completeRide,
    cancelRide,
    startTrip,
    verifyOtp,
    getPopularRoutes
} = require("../controllers/rideController");

// ─── Driver verification routes ────────────────────────────────────────────
const driverController = require("../controllers/driverController");

const { driverUpload, handleDriverDocUpload } = require("../middleware/driverDocUpload");

router.post(
    "/driver/submit-documents",
    authMiddleware,
    driverUpload.fields([
        { name: "dlImage", maxCount: 1 },
        { name: "rcImage", maxCount: 1 }
    ]),
    handleDriverDocUpload,      // ← manually uploads to Cloudinary, sets .path
    driverController.submitDocuments   // ← controller unchanged, still reads .path
);

router.get("/driver/verification-status", authMiddleware, driverController.getVerificationStatus);
// ──────────────────────────────────────────────────────────────────────────

// ─── Existing routes (unchanged) ──────────────────────────────────────────
router.post("/", authMiddleware, requirePermission("ride:create"), bookingLimiter, idempotency, createRide);

router.get("/", optionalAuthMiddleware, getRides);

// Public route: Dynamic top searched routes or fallback corridors
router.get("/popular-routes", getPopularRoutes);

router.get("/my-rides", authMiddleware, getMyRides);

router.get("/today", authMiddleware, getTodayRides);

router.get("/admin/all", authMiddleware, adminMiddleware, getAllRides);

router.get("/:id", authMiddleware, getRideById);

router.post("/:id/book", authMiddleware, requirePermission("ride:book"), bookingLimiter, idempotency, bookRide);

router.delete("/delete/:id", authMiddleware, deleteRide);

router.put("/edit/:id", authMiddleware, editRide);

router.put("/complete/:id", authMiddleware, completeRide);

router.put("/cancel/:id", authMiddleware, cancelRide);

// ─── Pickup OTP handshake ───────────────────────────────────────────────────
router.post("/:id/start-trip", authMiddleware, startTrip);
router.post("/:id/verify-otp", authMiddleware, verifyOtp);
// ───────────────────────────────────────────────────────────────────────────
// ──────────────────────────────────────────────────────────────────────────

module.exports = router;