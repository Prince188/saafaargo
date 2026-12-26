const express = require("express");
const router = express.Router();
const authMiddleware = require("../middleware/authMiddleware");
const adminMiddleware = require("../middleware/adminMiddleware");

const {
    createBlog,
    getBlogs,
    getSingleBlog,
    deleteBlog,
    updateBlog,
    getBlogById,
    uploadBlogImage,
} = require("../controllers/blogController");

const uploadBlogImageMiddleware = require("../middleware/blogUpload");

// Upload Image
router.post("/upload-image", authMiddleware, adminMiddleware, uploadBlogImageMiddleware, uploadBlogImage);

// Create
router.post("/", authMiddleware, adminMiddleware, createBlog);

// Get all
router.get("/", getBlogs);

// 👇 IMPORTANT: separate paths

// Get by SLUG (public)
// router.get("/slug/:slug", getSingleBlog);

// Get by ID (admin edit)
router.get("/id/:id", getBlogById);

// Update
router.put("/:id", authMiddleware, adminMiddleware, updateBlog);

// Delete
router.delete("/:id", authMiddleware, adminMiddleware, deleteBlog);

module.exports = router;