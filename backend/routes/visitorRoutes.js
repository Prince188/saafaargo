const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const { trackUniqueVisitor, getTodayVisitors, getVisitorStats, getTotalVisitors, getRecentVisitors } = require("../controllers/visitorController");

router.post("/track-visitor", trackUniqueVisitor);
router.get("/today", authMiddleware, adminMiddleware, getTodayVisitors);
router.get("/total", authMiddleware, adminMiddleware, getTotalVisitors);
router.get("/stats", authMiddleware, adminMiddleware, getVisitorStats);
router.get("/recent", authMiddleware, adminMiddleware, getRecentVisitors);

module.exports = router;