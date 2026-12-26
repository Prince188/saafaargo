import { getOfflineCache, setOfflineCache } from "./offlineCache";

const QUEUE_KEY = "offline_mutation_queue";

export async function enqueueOfflineMutation(item) {
    const existing = (await getOfflineCache(QUEUE_KEY)) || [];
    const next = [
        ...existing,
        {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            method: item.method,
            url: item.url,
            data: item.data,
            headers: item.headers || {},
            queuedAt: Date.now(),
        },
    ].slice(-50);
    await setOfflineCache(QUEUE_KEY, next, 7 * 24 * 60 * 60 * 1000);
    return next.length;
}

export async function getPendingOfflineMutations() {
    return (await getOfflineCache(QUEUE_KEY)) || [];
}

export async function flushOfflineMutations(axiosInstance) {
    const items = await getPendingOfflineMutations();
    if (!items.length) return 0;

    const remaining = [];
    let synced = 0;

    for (const item of items) {
        try {
            await axiosInstance.request({
                method: item.method,
                url: item.url,
                data: item.data,
                headers: item.headers,
            });
            synced += 1;
        } catch (err) {
            if (!err?.response) {
                remaining.push(item);
            }
        }
    }

    await setOfflineCache(QUEUE_KEY, remaining, 7 * 24 * 60 * 60 * 1000);
    return synced;
}

export function registerOfflineSyncListener(axiosInstance) {
    if (typeof window === "undefined") return () => {};
    const onOnline = () => {
        flushOfflineMutations(axiosInstance).catch(() => {});
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
}
