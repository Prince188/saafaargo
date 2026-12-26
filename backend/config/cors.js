const ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://localhost:3001",
    "http://localhost:8081",
    "http://127.0.0.1:3000",
    "https://safargo.co.in",
    "https://www.safargo.co.in",
    "https://saafaargo-three.vercel.app",
];

if (process.env.CORS_ORIGINS) {
    for (const origin of process.env.CORS_ORIGINS.split(",")) {
        const trimmed = origin.trim();
        if (trimmed && !ALLOWED_ORIGINS.includes(trimmed)) {
            ALLOWED_ORIGINS.push(trimmed);
        }
    }
}

function isOriginAllowed(origin) {
    if (!origin) return true; // Mobile native apps / server-to-server requests without Origin header
    return ALLOWED_ORIGINS.includes(origin);
}

module.exports = {
    ALLOWED_ORIGINS,
    isOriginAllowed,
};
