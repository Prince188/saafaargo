const mongoose = require("mongoose");

const deadLetterJobSchema = new mongoose.Schema(
    {
        jobName: { type: String, required: true, index: true },
        payload: { type: mongoose.Schema.Types.Mixed },
        errorMessage: { type: String, required: true },
        errorStack: { type: String, default: "" },
        attempts: { type: Number, default: 0 },
        status: { type: String, enum: ["failed", "requeued", "resolved"], default: "failed", index: true },
        lastFailedAt: { type: Date, default: Date.now },
    },
    { timestamps: true }
);

deadLetterJobSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("DeadLetterJob", deadLetterJobSchema);
