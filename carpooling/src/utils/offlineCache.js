const DB_NAME = "safargo_offline_db";
const STORE_NAME = "kv_cache";
const DB_VERSION = 1;

function openDb() {
    if (typeof indexedDB === "undefined") {
        return Promise.reject(new Error("IndexedDB unavailable"));
    }
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: "key" });
            }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

export async function setOfflineCache(key, value, ttlMs = 15 * 60 * 1000) {
    const entry = { key, value, expiresAt: Date.now() + ttlMs };
    try {
        const db = await openDb();
        await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readwrite");
            tx.objectStore(STORE_NAME).put(entry);
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
        return true;
    } catch {
        try {
            localStorage.setItem(`idb_fallback:${key}`, JSON.stringify(entry));
            return true;
        } catch {
            return false;
        }
    }
}

export async function getOfflineCache(key) {
    try {
        const db = await openDb();
        const entry = await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, "readonly");
            const req = tx.objectStore(STORE_NAME).get(key);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        });
        if (!entry) return null;
        if (entry.expiresAt <= Date.now()) return null;
        return entry.value;
    } catch {
        try {
            const raw = localStorage.getItem(`idb_fallback:${key}`);
            if (!raw) return null;
            const entry = JSON.parse(raw);
            if (!entry || entry.expiresAt <= Date.now()) return null;
            return entry.value;
        } catch {
            return null;
        }
    }
}
