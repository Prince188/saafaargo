const mongoose = require("mongoose");

const ledgerEntrySchema = new mongoose.Schema(
    {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        ride: { type: mongoose.Schema.Types.ObjectId, ref: "Ride", required: true, index: true },
        booking: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true, index: true },
        type: {
            type: String,
            enum: ["booking_hold", "booking_confirmed", "booking_declined", "booking_refund", "earning_credit"],
            required: true,
        },
        amount: { type: Number, default: 0 },
        seats: { type: Number, default: 0 },
        note: { type: String, default: "" },
    },
    { timestamps: true }
);

ledgerEntrySchema.index({ ride: 1, createdAt: -1 });

module.exports = mongoose.model("LedgerEntry", ledgerEntrySchema);
