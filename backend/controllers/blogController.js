const mongoose = require("mongoose");
const Blog = require("../models/Blog");
const cache = require("../util/cache");

function pickBlogFields(body = {}) {
    const allowed = ["title", "slug", "content", "excerpt", "image", "author", "tags", "published"];
    const out = {};
    for (const key of allowed) {
        if (body[key] !== undefined) out[key] = body[key];
    }
    return out;
}

exports.createBlog = async (req, res) => {
    try {
        const blog = await Blog.create(pickBlogFields(req.body));
        await cache.delPrefix("blogs:");
        res.status(201).json(blog);
    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

exports.getBlogs = async (req, res) => {
    try {
        const hasPaging = req.query.page !== undefined || req.query.limit !== undefined || req.query.cursor !== undefined;
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
        const cursor = req.query.cursor;
        const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
        const skip = cursor ? 0 : (page - 1) * limit;

        const filter = {};
        if (q) {
            filter.$text = { $search: q };
        }
        if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
            filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
        }

        const cacheKey = hasPaging || q ? `blogs:list:${cursor || page}:${limit}:${q}` : "blogs:list:all";
        const cached = await cache.getJson(cacheKey);
        if (cached) {
            if (cached.total !== undefined) {
                res.setHeader("X-Total-Count", String(cached.total));
                res.setHeader("X-Total-Pages", String(cached.totalPages));
                if (cached.nextCursor) res.setHeader("X-Next-Cursor", cached.nextCursor);
                res.setHeader("X-Has-More", String(Boolean(cached.hasMore)));
            }
            return res.json(cached.blogs);
        }

        const [rows, total] = await Promise.all([
            Blog.find(filter).sort({ _id: -1 }).skip(skip).limit(limit + 1).lean(),
            Blog.countDocuments(q ? { $text: { $search: q } } : {}),
        ]);

        const hasMore = rows.length > limit;
        const blogs = hasMore ? rows.slice(0, limit) : rows;
        const nextCursor = hasMore ? String(blogs[blogs.length - 1]._id) : null;
        const totalPages = Math.max(1, Math.ceil(total / limit));

        res.setHeader("X-Total-Count", String(total));
        res.setHeader("X-Total-Pages", String(totalPages));
        if (nextCursor) res.setHeader("X-Next-Cursor", nextCursor);
        res.setHeader("X-Has-More", String(hasMore));
        await cache.setJson(cacheKey, { blogs, total, totalPages, nextCursor, hasMore }, 120);

        res.json(blogs);
    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

exports.getSingleBlog = async (req, res) => {
    try {
        const blog = await Blog.findOne({
            slug: req.params.slug,
        }).lean();

        res.json(blog);
    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

exports.updateBlog = async (req, res) => {
    try {
        const blog = await Blog.findByIdAndUpdate(
            req.params.id,
            pickBlogFields(req.body),
            { new: true }
        );
        await cache.delPrefix("blogs:");

        res.json(blog);
    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

exports.deleteBlog = async (req, res) => {
    try {
        await Blog.findByIdAndDelete(req.params.id);
        await cache.delPrefix("blogs:");

        res.json({
            message: "Blog deleted",
        });
    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

exports.getBlogById = async (req, res) => {
    try {
        const blog = await Blog.findByIdAndUpdate(
            req.params.id,
            { $inc: { views: 1 } },
            { new: true }
        ).lean();

        if (!blog) {
            return res.status(404).json({
                message: "Blog not found",
            });
        }

        res.json(blog);

    } catch (error) {
        res.status(500).json({
            message: error.message,
        });
    }
};

exports.uploadBlogImage = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                message: "No image file provided."
            });
        }

        res.json({
            imageUrl: req.file.path
        });
    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
};