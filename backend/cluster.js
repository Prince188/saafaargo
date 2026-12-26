const cluster = require("cluster");
const os = require("os");
const logger = require("./util/logger");

const workers = Math.max(1, Number(process.env.WEB_CONCURRENCY) || Math.min(os.cpus().length, 4));

if (cluster.isPrimary) {
    logger.info("cluster_primary_started", { pid: process.pid, workers });
    for (let i = 0; i < workers; i += 1) {
        cluster.fork({
            ...process.env,
            ENABLE_IN_PROCESS_JOBS: i === 0 ? "true" : "false",
        });
    }
    cluster.on("exit", (worker, code) => {
        logger.warn("cluster_worker_exited", { workerPid: worker.process.pid, code });
        cluster.fork({ ...process.env, ENABLE_IN_PROCESS_JOBS: "false" });
    });
} else {
    require("./server");
}
