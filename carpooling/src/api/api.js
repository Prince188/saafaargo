import axios from "axios";

const API = axios.create({
    baseURL: process.env.REACT_APP_API_URL,
    timeout: 25000,
    withCredentials: true,
});

function nextRequestId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
        return crypto.randomUUID();
    }
    return `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

API.interceptors.request.use((req) => {
    const token = localStorage.getItem("token");

    if (token) {
        req.headers.Authorization = `Bearer ${token}`;
    }

    req.headers["X-Request-Id"] = req.headers["X-Request-Id"] || nextRequestId();

    if (
        req.method?.toLowerCase() === "post" &&
        !req.headers["Idempotency-Key"] &&
        /\/(rides|book|accept)\b/.test(req.url || "")
    ) {
        req.headers["Idempotency-Key"] = nextRequestId();
    }

    return req;
});

export default API;