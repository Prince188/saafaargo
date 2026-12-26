const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:5000/api";
const SENTRY_DSN = process.env.REACT_APP_SENTRY_DSN || "";

function sendToBackend(payload) {
    try {
        if (typeof fetch !== "function") return;
        fetch(`${API_BASE}/client-errors`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            keepalive: true,
        }).catch(() => {});
    } catch {
        // Never crash during error reporting
    }
}

export function captureException(error, extra = {}) {
    const message = error?.message || String(error || "Unknown error");
    const stack = error?.stack || "";
    const payload = {
        platform: "web",
        message,
        stack,
        url: typeof window !== "undefined" ? window.location.href : "",
        release: process.env.REACT_APP_VERSION || "1.0.0",
        sentryConfigured: Boolean(SENTRY_DSN),
        ...extra,
    };

    if (process.env.NODE_ENV === "development") {
        console.error("[CrashReporter]", message, extra);
    }

    sendToBackend(payload);
}

export function initGlobalCrashHandlers() {
    if (typeof window === "undefined") return;
    window.addEventListener("error", (event) => {
        captureException(event.error || event.message, { source: "window.error" });
    });
    window.addEventListener("unhandledrejection", (event) => {
        captureException(event.reason, { source: "unhandledrejection" });
    });
}
