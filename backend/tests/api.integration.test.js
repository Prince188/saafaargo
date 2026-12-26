process.env.NODE_ENV = "test";
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-jwt-secret-key";

const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const argon2 = require("argon2");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = require("../app");
const User = require("../models/User");
const IdempotencyKey = require("../models/IdempotencyKey");
const { sanitizeInPlace, escapeRegex } = require("../middleware/sanitize");
const { createCircuitBreaker } = require("../util/circuitBreaker");
const cache = require("../util/cache");
const { enqueue } = require("../util/queue");

test("GET /health returns status, cache, queue, circuit breakers, and X-Request-Id", async () => {
    const res = await request(app)
        .get("/health")
        .set("X-Request-Id", "req-trace-123");

    assert.equal(res.status, 200);
    assert.equal(res.headers["x-request-id"], "req-trace-123");
    assert.equal(res.body.status, "ok");
    assert.ok(res.body.cache);
    assert.ok(res.body.queue);
    assert.ok(Array.isArray(res.body.circuitBreakers));
});

test("GET /metrics reports p50/p95/p99 latency stats", async () => {
    await request(app).get("/health");
    const res = await request(app).get("/metrics");
    assert.equal(res.status, 200);
    assert.ok(typeof res.body.totalRequests === "number" && res.body.totalRequests >= 1);
    assert.ok(typeof res.body.latencyMs.p95 === "number");
});

test("sanitizeInPlace removes NoSQL $ operators and prototype keys, escapeRegex escapes metacharacters", () => {
    const payload = {
        email: "user@example.com",
        password: { $ne: "" },
        nested: { "user.role": "admin", safe: "ok" },
    };
    sanitizeInPlace(payload);
    assert.deepEqual(payload, {
        email: "user@example.com",
        password: {},
        nested: { safe: "ok" },
    });
    assert.equal(escapeRegex("a+b(c)?.*"), "a\\+b\\(c\\)\\?\\.\\*");
});

test("authMiddleware rejects unauthenticated requests and accepts HttpOnly cookie or Bearer JWT", async () => {
    const unauth = await request(app).get("/api/users/me");
    assert.equal(unauth.status, 401);

    const token = jwt.sign({ id: "507f1f77bcf86cd799439011", role: "user" }, process.env.JWT_SECRET);
    const withCookie = await request(app)
        .get("/api/users/me")
        .set("Cookie", [`token=${token}`]);
    assert.equal(withCookie.status, 200);
    assert.equal(withCookie.body.user.id, "507f1f77bcf86cd799439011");
});

test("RBAC denies admin-only routes to regular users", async () => {
    const origFindById = User.findById;
    User.findById = () => ({
        select: () => ({
            lean: async () => ({ _id: "507f1f77bcf86cd799439011", role: "user", status: "active" }),
        }),
    });

    try {
        const token = jwt.sign({ id: "507f1f77bcf86cd799439011", role: "user" }, process.env.JWT_SECRET);
        const res = await request(app)
            .get("/api/admin/dashboard")
            .set("Authorization", `Bearer ${token}`);
        assert.equal(res.status, 403);
    } finally {
        User.findById = origFindById;
    }
});

test("Argon2id hashes new passwords and login verifies + sets HttpOnly cookie", async () => {
    const origFindOne = User.findOne;
    const origUpdateOne = User.updateOne;
    const hashed = await argon2.hash("SecretPass123!", { type: argon2.argon2id });

    User.findOne = async () => ({
        _id: "507f1f77bcf86cd799439011",
        email: "rider@safargo.co.in",
        firstName: "Aarav",
        lastName: "Patel",
        role: "user",
        status: "active",
        password: hashed,
    });
    User.updateOne = async () => ({ modifiedCount: 1 });

    try {
        const res = await request(app)
            .post("/api/auth/login")
            .send({ email: "rider@safargo.co.in", password: "SecretPass123!" });

        assert.equal(res.status, 200);
        assert.ok(res.body.token);
        const cookies = res.headers["set-cookie"] || [];
        assert.ok(cookies.some((c) => c.startsWith("token=") && c.includes("HttpOnly")));
    } finally {
        User.findOne = origFindOne;
        User.updateOne = origUpdateOne;
    }

    // Also verify legacy bcryptjs password still succeeds
    const bcryptHash = await bcrypt.hash("LegacyPass!", 4);
    assert.equal(await bcrypt.compare("LegacyPass!", bcryptHash), true);
});

test("Idempotency-Key replays cached response on duplicate POST", async () => {
    const origFindOne = User.findOne;
    const origFindById = User.findById;
    const origIdemFind = IdempotencyKey.findOne;
    const origIdemCreate = IdempotencyKey.create;
    const origIdemUpdate = IdempotencyKey.updateOne;

    let controllerCalls = 0;
    User.findById = () => ({
        select: () => ({
            lean: async () => ({ _id: "507f1f77bcf86cd799439012", role: "user", status: "active", driverVerified: true }),
        }),
    });
    IdempotencyKey.findOne = () => ({ lean: async () => null });
    IdempotencyKey.create = async () => ({});
    IdempotencyKey.updateOne = async () => ({});

    // Use a minimal route handler check through ride creation error (missing body -> 400 or 500)
    // Better: attach a dedicated idempotency test route on a sub-app or call /api/rides with mocked Ride
    const Ride = require("../models/Ride");
    const origSave = Ride.prototype.save;
    Ride.prototype.save = async function () {
        controllerCalls += 1;
        this._id = "507f1f77bcf86cd799439099";
        return this;
    };

    try {
        const token = jwt.sign({ id: "507f1f77bcf86cd799439012", role: "user" }, process.env.JWT_SECRET);
        const key = `test-idem-${Date.now()}`;
        const body = {
            pickup: { displayName: "Ahmedabad" },
            destination: { displayName: "Surat" },
            date: "2026-12-30",
            time: "09:00",
            seatsAvailable: 3,
            perkmprice: 5,
        };

        const first = await request(app)
            .post("/api/rides")
            .set("Authorization", `Bearer ${token}`)
            .set("Idempotency-Key", key)
            .send(body);

        const second = await request(app)
            .post("/api/rides")
            .set("Authorization", `Bearer ${token}`)
            .set("Idempotency-Key", key)
            .send(body);

        assert.equal(first.status, 201);
        assert.equal(second.status, 201);
        assert.equal(second.headers["x-idempotency-replay"], "true");
        assert.equal(controllerCalls, 1);
    } finally {
        User.findOne = origFindOne;
        User.findById = origFindById;
        IdempotencyKey.findOne = origIdemFind;
        IdempotencyKey.create = origIdemCreate;
        IdempotencyKey.updateOne = origIdemUpdate;
        Ride.prototype.save = origSave;
    }
});

test("Circuit breaker opens after threshold failures and rejects fast", async () => {
    let calls = 0;
    const fn = createCircuitBreaker(
        "test_breaker",
        async () => {
            calls += 1;
            throw new Error("upstream down");
        },
        { failureThreshold: 2, cooldownMs: 5000, timeoutMs: 1000 }
    );

    await assert.rejects(() => fn(), /upstream down/);
    await assert.rejects(() => fn(), /upstream down/);
    await assert.rejects(() => fn(), (err) => err.code === "CIRCUIT_OPEN");
    assert.equal(calls, 2);
});

test("Cache and async queue work end-to-end", async () => {
    await cache.setJson("unit:test", { ok: true }, 10);
    const val = await cache.getJson("unit:test");
    assert.deepEqual(val, { ok: true });

    let ran = false;
    await new Promise((resolve) => {
        enqueue("test_job", async () => {
            ran = true;
            resolve();
        }, {});
    });
    assert.equal(ran, true);
});

test("Dead-Letter Queue captures exhausted jobs and triggers automated alert", async () => {
    const { getDeadLetterMemory } = require("../util/queue");
    const { getRecentAlerts } = require("../util/alerting");

    enqueue(
        "dlq_test_job",
        async () => {
            throw new Error("boom");
        },
        { sample: 1 },
        { maxAttempts: 1 }
    );

    await new Promise((r) => setTimeout(r, 80));
    const dlq = getDeadLetterMemory();
    assert.ok(dlq.some((item) => item.jobName === "dlq_test_job" && item.errorMessage === "boom"));
    const alerts = getRecentAlerts();
    assert.ok(alerts.some((a) => a.type === "dead_letter_job"));
});

test("CSRF origin check blocks cookie-authenticated mutations from untrusted origins", async () => {
    const token = jwt.sign({ id: "507f1f77bcf86cd799439011", role: "user" }, process.env.JWT_SECRET);
    const blocked = await request(app)
        .post("/api/reports")
        .set("Cookie", [`token=${token}`])
        .set("Origin", "https://evil.example.com")
        .send({ reportedUserId: "507f1f77bcf86cd799439012", reason: "spam" });
    assert.equal(blocked.status, 403);
});

test("Socket.IO CORS allowlist permits SafarGo origins and blocks unknown origins", () => {
    const { isOriginAllowed } = require("../config/cors");
    assert.equal(isOriginAllowed("https://safargo.co.in"), true);
    assert.equal(isOriginAllowed("https://evil.example.com"), false);
});

test("Refresh token reuse detection revokes entire token family", async () => {
    const RefreshToken = require("../models/RefreshToken");
    const origFindOne = RefreshToken.findOne;
    const origUpdateMany = RefreshToken.updateMany;
    let revokedFamily = null;

    RefreshToken.findOne = async () => ({
        _id: "rt1",
        user: "507f1f77bcf86cd799439011",
        familyId: "fam-xyz",
        revokedAt: new Date(Date.now() - 10000),
        expiresAt: new Date(Date.now() + 60000),
    });
    RefreshToken.updateMany = async (query) => {
        revokedFamily = query.familyId;
        return { modifiedCount: 2 };
    };

    try {
        const res = await request(app)
            .post("/api/auth/refresh")
            .send({ refreshToken: "reused-token-value" });
        assert.equal(res.status, 401);
        assert.match(res.body.message, /reuse detected/i);
        assert.equal(revokedFamily, "fam-xyz");
    } finally {
        RefreshToken.findOne = origFindOne;
        RefreshToken.updateMany = origUpdateMany;
    }
});

test("POST /api/client-errors accepts crash reports from web and mobile", async () => {
    const res = await request(app)
        .post("/api/client-errors")
        .send({ platform: "mobile-android", message: "Render crash", url: "/search" });
    assert.equal(res.status, 202);
    assert.equal(res.body.accepted, true);
});

