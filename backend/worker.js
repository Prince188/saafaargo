require("dotenv").config();

const connectDB = require("./config/db");
const logger = require("./util/logger");
const { startDepartureReminderJob } = require("./util/departureReminder");

(async () => {
    await connectDB();
    logger.info("worker_started", { pid: process.pid });
    startDepartureReminderJob();
})();
