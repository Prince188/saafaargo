const { rateLimit } = require("express-rate-limit");

const isTest = process.env.NODE_ENV === "test";

function createLimiter({ windowMs, max, message }) {
    return rateLimit({
        windowMs,
        max: isTest ? 10000 : max,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: {
            success: false,
            message,
        },
    });
}

const globalLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: "Too many requests from this IP. Please slow down and try again shortly.",
});

const authLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 25,
    message: "Too many authentication attempts. Please wait 15 minutes and try again.",
});

const bookingLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: "Too many booking or ride requests. Please try again in a few minutes.",
});

module.exports = {
    globalLimiter,
    authLimiter,
    bookingLimiter,
};
