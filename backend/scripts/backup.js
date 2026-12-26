require("dotenv").config();

const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const logger = require("../util/logger");

const BACKUP_DIR = path.join(__dirname, "..", "backups");
const RETENTION_DAYS = Number(process.env.BACKUP_RETENTION_DAYS) || 7;

async function runBackup() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is required to run database backup");
    }

    await mongoose.connect(process.env.MONGO_URI, {
        serverSelectionTimeoutMS: 10000,
    });

    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    const targetDir = path.join(BACKUP_DIR, timestamp);
    fs.mkdirSync(targetDir, { recursive: true });

    const collections = await mongoose.connection.db.listCollections().toArray();
    const summary = {};

    for (const col of collections) {
        const docs = await mongoose.connection.db.collection(col.name).find({}).toArray();
        fs.writeFileSync(path.join(targetDir, `${col.name}.json`), JSON.stringify(docs));
        summary[col.name] = docs.length;
    }

    // Prune backups older than RETENTION_DAYS
    const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
    for (const entry of fs.readdirSync(BACKUP_DIR)) {
        const full = path.join(BACKUP_DIR, entry);
        const stat = fs.statSync(full);
        if (stat.isDirectory() && stat.mtimeMs < cutoff) {
            fs.rmSync(full, { recursive: true, force: true });
        }
    }

    await mongoose.disconnect();
    logger.info("database_backup_completed", { targetDir, summary });
    return { targetDir, summary };
}

if (require.main === module) {
    runBackup()
        .then(() => process.exit(0))
        .catch((err) => {
            logger.error("database_backup_failed", { error: err.message });
            process.exit(1);
        });
}

module.exports = { runBackup };
