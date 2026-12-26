require("dotenv").config();

const connectDB = require("./config/db");
const app = require("./app");
const logger = require("./util/logger");
const { startDepartureReminderJob } = require("./util/departureReminder");
const { initSocketServer } = require("./util/socket");

connectDB();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
    logger.info("server_started", { port: PORT, pid: process.pid });
    if (process.env.ENABLE_IN_PROCESS_JOBS !== "false") {
        startDepartureReminderJob();
    }
});

initSocketServer(server);

function shutdown(signal) {
    logger.info("server_shutting_down", { signal });
    server.close(() => process.exit(0));
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
