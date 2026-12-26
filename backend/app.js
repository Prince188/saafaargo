require("dotenv").config();

const express = require("express");
const cors = require("cors");
const compression = require("compression");
const cookieParser = require("cookie-parser");
const mongoose = require("mongoose");
const zlib = require("zlib");

const { isOriginAllowed } = require("./config/cors");
const requestTracer = require("./middleware/requestTracer");
const { metricsMiddleware, getMetricsSnapshot } = require("./middleware/metrics");
const apiTimeout = require("./middleware/timeout");
const { sanitizeMiddleware } = require("./middleware/sanitize");
const csrfOriginCheck = require("./middleware/csrfOriginCheck");
const { globalLimiter } = require("./middleware/rateLimiter");
const cache = require("./util/cache");
const { getQueueStats } = require("./util/queue");
const { getBreakerStates } = require("./util/circuitBreaker");
const { getRecentAlerts } = require("./util/alerting");
const logger = require("./util/logger");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const vehicleRoutes = require("./routes/vehicleRoutes");
const rideRoutes = require("./routes/rideRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const blogRoutes = require("./routes/blogRoutes");
const newsletterRoutes = require("./routes/newsletterRoutes");
const contactRoutes = require("./routes/contactRoutes");
const adminRoutes = require("./routes/adminRoutes");
const mapsRoutes = require("./routes/mapsRoutes");

const app = express();

// Trust reverse proxy / load balancer headers (Render, Nginx, Cloudflare)
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(cors({
    origin(origin, callback) {
        if (isOriginAllowed(origin)) return callback(null, true);
        return callback(null, false);
    },
    credentials: true,
    exposedHeaders: [
        "X-Request-Id",
        "X-Total-Count",
        "X-Total-Pages",
        "X-Next-Cursor",
        "X-Has-More",
        "X-Idempotency-Replay",
    ],
}));

app.use(compression({
    threshold: 1024,
    filter: (req, res) => {
        if (req.headers["x-no-compression"]) return false;
        return compression.filter(req, res);
    },
    brotli: {
        params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
        },
    },
}));

app.use(express.json({ limit: "2mb" }));
app.use(cookieParser());
app.use(requestTracer);
app.use(metricsMiddleware);
app.use(apiTimeout(Number(process.env.API_TIMEOUT_MS) || 25000));
app.use(sanitizeMiddleware);
app.use(csrfOriginCheck);

// Health & readiness endpoints for load balancers / auto-rollback checks
app.get("/health", (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(200).json({
        status: "ok",
        uptimeSeconds: Math.round(process.uptime()),
        dbState: mongoose.connection.readyState,
        dbReady,
        cache: cache.getStatus(),
        queue: getQueueStats(),
        circuitBreakers: getBreakerStates(),
        alerts: getRecentAlerts().slice(0, 10),
    });
});

app.get("/ready", (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({ ready: dbReady });
});

app.get("/metrics", (_req, res) => {
    res.json({
        ...getMetricsSnapshot(),
        cache: cache.getStatus(),
        queue: getQueueStats(),
        circuitBreakers: getBreakerStates(),
        alerts: getRecentAlerts().slice(0, 20),
    });
});

// Client crash telemetry intake (Web ErrorBoundary / Mobile AppErrorBoundary)
app.post("/api/client-errors", globalLimiter, (req, res) => {
    const body = req.body || {};
    logger.error("client_crash_report", {
        requestId: req.id,
        platform: String(body.platform || "unknown").slice(0, 32),
        message: String(body.message || "Client error").slice(0, 500),
        stack: String(body.stack || "").slice(0, 2000),
        url: String(body.url || "").slice(0, 300),
        release: String(body.release || "").slice(0, 64),
    });
    res.status(202).json({ accepted: true, requestId: req.id });
});

app.use("/api", globalLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/vehicles", vehicleRoutes);
app.use("/api/rides", rideRoutes);
app.use("/api/visitor", require("./routes/visitorRoutes"));
app.use("/api/bookings", bookingRoutes);
app.use("/api/blogs", blogRoutes);
app.use("/api/newsletter", newsletterRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reports", require("./routes/reportRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.use("/api/ratings", require("./routes/ratingRoutes"));
app.use("/api/maps", mapsRoutes);

app.use((err, req, res, _next) => {
    logger.error("unhandled_route_error", {
        requestId: req.id,
        method: req.method,
        path: req.originalUrl,
        error: err?.message || "Internal server error",
    });
    const status = err?.status || err?.statusCode || 500;
    res.status(status).json({
        success: false,
        message: status >= 500 ? "Internal server error" : err.message,
        requestId: req.id,
    });
});

module.exports = app;
