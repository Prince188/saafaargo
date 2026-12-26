const LEVELS = { error: 0, warn: 1, info: 2, debug: 3 };
const currentLevel = LEVELS[process.env.LOG_LEVEL] ?? LEVELS.info;

function write(level, msg, meta = {}) {
    if (LEVELS[level] > currentLevel) return;
    const entry = {
        ts: new Date().toISOString(),
        level,
        msg,
        service: "safargo-backend",
        ...meta,
    };
    const line = JSON.stringify(entry);
    if (level === "error") {
        console.error(line);
    } else if (level === "warn") {
        console.warn(line);
    } else {
        console.log(line);
    }
}

module.exports = {
    error: (msg, meta) => write("error", msg, meta),
    warn: (msg, meta) => write("warn", msg, meta),
    info: (msg, meta) => write("info", msg, meta),
    debug: (msg, meta) => write("debug", msg, meta),
};
