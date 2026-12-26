import axios from 'axios';
import { showError, showSuccess } from './toastConfig';
import { enqueueOfflineMutation, registerOfflineSyncListener } from './offlineSyncQueue';

const API = axios.create({
    baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5000/api',
    timeout: 25000,
    withCredentials: true,
});

registerOfflineSyncListener(API);

function createClientRequestId() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `web-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

let refreshPromise = null;

// Request interceptor
API.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        config.headers['X-Request-Id'] = config.headers['X-Request-Id'] || createClientRequestId();

        // Attach an Idempotency-Key for state-changing ride/booking creation
        if (
            config.method?.toLowerCase() === 'post' &&
            !config.headers['Idempotency-Key'] &&
            /\/(rides|book|accept)\b/.test(config.url || '')
        ) {
            config.headers['Idempotency-Key'] = createClientRequestId();
        }
        return config;
    },
    (error) => {
        showError('Request failed. Please check your connection.');
        return Promise.reject(error);
    }
);

// Response interceptor (handles token refresh rotation + offline sync queueing)
API.interceptors.response.use(
    (response) => {
        if (response.config.method === 'post') {
            showSuccess('Created successfully!');
        } else if (response.config.method === 'put') {
            showSuccess('Updated successfully!');
        } else if (response.config.method === 'delete') {
            showSuccess('Deleted successfully!');
        }
        return response;
    },
    async (error) => {
        const originalConfig = error.config || {};
        const reqId = error.response?.headers?.['x-request-id'] || originalConfig.headers?.['X-Request-Id'];

        // Attempt silent refresh token rotation on 401 once per request
        if (
            error.response?.status === 401 &&
            !originalConfig._retried &&
            !/\/auth\/(login|register|refresh)\b/.test(originalConfig.url || '')
        ) {
            originalConfig._retried = true;
            try {
                if (!refreshPromise) {
                    const storedRefresh = localStorage.getItem('refreshToken');
                    refreshPromise = axios
                        .post(
                            `${API.defaults.baseURL}/auth/refresh`,
                            storedRefresh ? { refreshToken: storedRefresh } : {},
                            { withCredentials: true, timeout: 15000 }
                        )
                        .finally(() => {
                            refreshPromise = null;
                        });
                }
                const refreshRes = await refreshPromise;
                if (refreshRes.data?.token) {
                    localStorage.setItem('token', refreshRes.data.token);
                    if (refreshRes.data.refreshToken) {
                        localStorage.setItem('refreshToken', refreshRes.data.refreshToken);
                    }
                    originalConfig.headers = originalConfig.headers || {};
                    originalConfig.headers.Authorization = `Bearer ${refreshRes.data.token}`;
                    return API.request(originalConfig);
                }
            } catch {
                // Fall through to normal 401 logout redirect
            }
        }

        // Queue safe offline retries when network is down
        if (
            !error.response &&
            error.code !== 'ECONNABORTED' &&
            originalConfig.headers?.['Idempotency-Key'] &&
            /^(post|put|delete)$/i.test(originalConfig.method || '')
        ) {
            enqueueOfflineMutation({
                method: originalConfig.method,
                url: originalConfig.url,
                data: originalConfig.data,
                headers: {
                    'Idempotency-Key': originalConfig.headers['Idempotency-Key'],
                    'X-Request-Id': originalConfig.headers['X-Request-Id'],
                },
            }).catch(() => {});
        }

        if (error.code === 'ECONNABORTED') {
            showError('Request timed out. Please try again.');
        } else if (error.response) {
            switch (error.response.status) {
                case 400:
                    showError(error.response.data.message || 'Bad request');
                    break;
                case 401:
                    showError('Session expired. Please login again.');
                    localStorage.removeItem('token');
                    localStorage.removeItem('refreshToken');
                    window.location.href = '/login';
                    break;
                case 403:
                    showError('You don\'t have permission to perform this action');
                    break;
                case 404:
                    showError('Resource not found');
                    break;
                case 429:
                    showError('Too many requests. Please slow down and try again shortly.');
                    break;
                case 500:
                case 504:
                    showError(reqId ? `Server error (ref: ${reqId}). Please try again later.` : 'Server error. Please try again later.');
                    break;
                default:
                    showError(error.response.data.message || 'Something went wrong');
            }
        } else if (error.request) {
            showError('Network error. Saved to sync when back online.');
        } else {
            showError('An unexpected error occurred');
        }
        return Promise.reject(error);
    }
);

export default API;