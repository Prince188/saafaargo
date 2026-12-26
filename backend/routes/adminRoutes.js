// ─── Add these 3 routes to your existing adminRoutes.js ───────────────────
// (import driverController at the top of that file alongside your other imports)
const express = require("express");
const router = express.Router();

const driverController = require("../controllers/driverController");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const { getRecentActivities, getAdminDashboard, getSearchAnalytics, getDeadLetterJobs, retryDeadLetterJob } = require("../controllers/adminController");

router.use(authMiddleware, adminMiddleware);

router.get("/drivers", driverController.getAllDrivers);
router.patch("/drivers/:userId/approve", driverController.approveDriver);
router.patch("/drivers/:userId/reject", driverController.rejectDriver);

router.get("/dashboard", getAdminDashboard);
router.get("/recent-activities", getRecentActivities);
router.get("/search-analytics", getSearchAnalytics);
router.get("/dlq", getDeadLetterJobs);
router.post("/dlq/:id/retry", retryDeadLetterJob);

module.exports = router;

// ──────────────────────────────────────────────────────────────────────────