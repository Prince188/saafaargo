const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const {
    subscribe,
    unsubscribe,
    getSubscribers,
    removeSubscriber,
} = require("../controllers/newsletterController");

router.post("/subscribe", subscribe);
router.post("/unsubscribe", unsubscribe);

router.get("/", authMiddleware, adminMiddleware, getSubscribers);
router.delete("/:id", authMiddleware, adminMiddleware, removeSubscriber);

module.exports = router;