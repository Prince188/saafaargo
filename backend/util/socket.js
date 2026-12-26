const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const { ALLOWED_ORIGINS, isOriginAllowed } = require("../config/cors");
const logger = require("./logger");

let ioInstance = null;

function initSocketServer(httpServer) {
    ioInstance = new Server(httpServer, {
        cors: {
            origin(origin, callback) {
                if (isOriginAllowed(origin)) {
                    return callback(null, true);
                }
                logger.warn("socket_cors_blocked", { origin });
                return callback(new Error("Origin not allowed by Socket.IO CORS policy"), false);
            },
            credentials: true,
            methods: ["GET", "POST"],
        },
        pingTimeout: 20000,
        pingInterval: 25000,
    });

    ioInstance.use((socket, next) => {
        try {
            const rawToken =
                socket.handshake.auth?.token ||
                socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, "");
            if (!rawToken) {
                return next(new Error("Authentication token required"));
            }
            const decoded = jwt.verify(rawToken, process.env.JWT_SECRET);
            socket.user = { id: decoded.id || decoded._id, role: decoded.role };
            return next();
        } catch {
            return next(new Error("Invalid authentication token"));
        }
    });

    ioInstance.on("connection", (socket) => {
        socket.on("ride:join", (rideId) => {
            if (typeof rideId === "string" && rideId.trim()) {
                socket.join(`ride:${rideId.trim()}`);
            }
        });

        socket.on("ride:leave", (rideId) => {
            if (typeof rideId === "string" && rideId.trim()) {
                socket.leave(`ride:${rideId.trim()}`);
            }
        });
    });

    logger.info("socket_server_initialized", { allowedOriginsCount: ALLOWED_ORIGINS.length });
    return ioInstance;
}

function getIO() {
    return ioInstance;
}

module.exports = {
    initSocketServer,
    getIO,
};
