const express = require("express");
const { createContact, getContacts } = require("../controllers/contactController");
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");
const router = express.Router();

router.post("/", createContact);

router.get("/", authMiddleware, adminMiddleware, getContacts);

module.exports = router;