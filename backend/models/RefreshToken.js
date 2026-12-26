const mongoose = require("mongoose");

const refreshTokenSchema = new mongoose.Schema(
    {
        tokenHash: { type: String, required: true, unique: true, index: true },
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        familyId: { type: String, required: true, index: true },
        revokedAt: { type: Date, default: null },
        replacedByTokenHash: { type: String, default: null },
        expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    },
    { timestamps: true }
);

module.exports = mongoose.model("RefreshToken", refreshTokenSchema);
