const logger = require("./logger");

const MAX_ALERTS = 100;
const COOLDOWN_MS = Number(process.env.ALERT_COOLDOWN_MS) || 60000;

const recentAlerts = [];
const lastAlertByKey = new Map();

/**
 * Emits a deduplicated operational alert (p95 latency spike, circuit breaker open, DLQ failure).
 * Stores recent alerts in memory for /health & /metrics and optionally forwards to ALERT_WEBHOOK_URL.
 */
async function triggerAlert(type, severity, message, details = {}) {
    const key = `${type}:${details.route || details.breaker || details.job || "global"}`;
    const now = Date.now();
    const last = lastAlertByKey.get(key) || 0;
    if (now - last < COOLDOWN_MS) return false;
    lastAlertByKey.set(key, now);

    const alert = {
        ts: new Date(now).toISOString(),
        type,
        severity,
        message,
        details,
    };

    recentAlerts.unshift(alert);
    if (recentAlerts.length > MAX_ALERTS) recentAlerts.pop();

    logger.error("operational_alert", alert);

    const webhook = process.env.ALERT_WEBHOOK_URL;
    if (webhook) {
        try {
            await fetch(webhook, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    text: `[SafarGo ${severity.toUpperCase()}] ${type}: ${message}`,
                    alert,
                }),
                signal: AbortSignal.timeout(5000),
            });
        } catch (err) {
            logger.warn("alert_webhook_failed", { error: err.message });
        }
    }
    return true;
}

function getRecentAlerts() {
    return [...recentAlerts];
}

module.exports = {
    triggerAlert,
    getRecentAlerts,
};
