const mongoose = require("mongoose");

const idempotencyKeySchema = new mongoose.Schema(
    {
        key: { type: String, required: true },
        scope: { type: String, required: true },
        statusCode: { type: Number },
        responseBody: { type: mongoose.Schema.Types.Mixed },
        inProgress: { type: Boolean, default: true },
        expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    },
    { timestamps: true }
);

idempotencyKeySchema.index({ key: 1, scope: 1 }, { unique: true });

module.exports = mongoose.model("IdempotencyKey", idempotencyKeySchema);
