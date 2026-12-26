const mongoose = require("mongoose");
const logger = require("./logger");

function isStandaloneMongoError(err) {
    const msg = String(err?.message || "");
    return (
        err?.code === 20 ||
        err?.codeName === "IllegalOperation" ||
        msg.includes("Transaction numbers are only allowed on a replica set")
    );
}

/**
 * Executes `work(session)` inside an atomic MongoDB transaction when running on a replica set / Atlas.
 * Falls back cleanly to non-session execution on standalone local MongoDB instances.
 */
async function runInTransaction(work) {
    if (mongoose.connection.readyState !== 1) {
        return work(null);
    }

    const session = await mongoose.startSession();
    try {
        let output;
        await session.withTransaction(async () => {
            output = await work(session);
        });
        return output;
    } catch (err) {
        if (isStandaloneMongoError(err)) {
            logger.warn("mongo_transaction_fallback_standalone", { reason: err.message });
            return work(null);
        }
        throw err;
    } finally {
        await session.endSession().catch(() => {});
    }
}

module.exports = { runInTransaction };
