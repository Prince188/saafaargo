const mongoose = require("mongoose");

const blogSchema = new mongoose.Schema(
{
    title: {
        type: String,
        required: true,
    },

    slug: {
        type: String,
        required: true,
        unique: true,
    },

    content: {
        type: String,
        required: true,
    },

    image: {
        type: String,
    },

    author: {
        type: String,
        default: "Admin",
    },

    tags: [String],

    views: {
        type: Number,
        default: 0,
    },
},
{
    timestamps: true,
}
);

blogSchema.index({ createdAt: -1 });
blogSchema.index({ title: "text", content: "text", tags: "text" });

module.exports = mongoose.model("Blog", blogSchema);