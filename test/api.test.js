// HTTP-level tests: the real Express app + real JWT/bcrypt, with the MySQL pool replaced by an
// in-memory fake. No database needed.  Run with:  npm test
process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-secret-".padEnd(48, "x");

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const bcrypt = require("bcryptjs");

const ADMIN_EMAIL = "admin@example.com";
const ADMIN_PASSWORD = "correct-horse-battery";
const ADMIN_HASH = bcrypt.hashSync(ADMIN_PASSWORD, 4); // low cost: keeps the tests fast

const row = {
    id: 1, title: "Ginjo Thakurgaon", location: "Ginjo Thakurgaon, Ranchi", city: "Ranchi",
    price_inr: 22000000, area_sqft: 7241, facing: "Road", status: "premium", description: "d",
    image_url: "images/ginjo-thakurgaon.jpg", latitude: null, longitude: null, is_featured: 1,
    created_at: new Date()
};

const calls = []; // every SQL statement the app ran
const fakePool = {
    async query(sql, params = []) {
        const s = sql.replace(/\s+/g, " ").trim();
        calls.push({ sql: s, params });
        assert.equal((s.match(/\?/g) || []).length, params.length, `placeholder/param mismatch in: ${s}`);

        if (/^INSERT/.test(s)) return [{ insertId: 7 }];
        if (/^(UPDATE|DELETE)/.test(s)) return [{ affectedRows: 1 }];
        if (/FROM admins/.test(s)) {
            return [params[0] === ADMIN_EMAIL ? [{ id: 1, email: ADMIN_EMAIL, password_hash: ADMIN_HASH }] : []];
        }
        if (/COUNT\(\*\) AS total/.test(s)) return [[{ total: 2 }]];
        if (/COUNT\(\*\) AS newCount/.test(s)) return [[{ newCount: 1 }]];
        if (/SELECT DISTINCT city/.test(s)) return [[{ city: "Ranchi" }]];
        if (/FROM properties WHERE id = \?/.test(s)) return [params[0] === 999 ? [] : [{ ...row, id: params[0] }]];
        if (/FROM properties/.test(s)) return [[row]];
        if (/FROM enquiries/.test(s)) return [[]];
        if (/^SELECT 1/.test(s)) return [[{ 1: 1 }]];
        throw new Error("Unexpected SQL in test: " + s);
    }
};

// Replace server/db.js with the fake BEFORE the app is loaded.
const dbPath = require.resolve("../server/db");
require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: { pool: fakePool } };
const app = require("../server/app");

let server;
let base;
before(async () => {
    await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
    base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
    await new Promise((resolve) => {
        server.close(resolve);
        if (server.closeAllConnections) server.closeAllConnections();
    });
});

async function call(method, url, { body, raw, token } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(base + url, {
        method,
        headers,
        body: raw !== undefined ? raw : body ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (_) { /* not JSON (HTML page) */ }
    return { status: res.status, headers: res.headers, json, text };
}

const validProperty = {
    title: "Kanke Road Plot", location: "Kanke Road, Ranchi", city: "Ranchi",
    price_inr: 4500000, area_sqft: 1800, is_featured: true
};

test("health check reaches the database layer", async () => {
    const r = await call("GET", "/api/health");
    assert.equal(r.status, 200);
    assert.equal(r.json.status, "ok");
});

test("security headers are set and API responses are not cached", async () => {
    const r = await call("GET", "/api/health");
    assert.ok(r.headers.get("content-security-policy"), "CSP header missing");
    assert.equal(r.headers.get("x-powered-by"), null);
    assert.equal(r.headers.get("cache-control"), "no-store");
});

test("GET /api/properties returns data and pagination meta", async () => {
    const r = await call("GET", "/api/properties");
    assert.equal(r.status, 200);
    assert.equal(r.json.data.length, 1);
    assert.equal(r.json.meta.total, 2);
    assert.equal(r.json.meta.totalPages, 1);
    assert.equal(r.json.data[0].price_inr, 22000000);
    assert.equal(r.json.data[0].is_featured, true);
});

test("filters become parameterised SQL and a bad sort key falls back safely", async () => {
    calls.length = 0;
    const r = await call("GET", "/api/properties?city=Ranchi&minPrice=100&sort=price_asc;DROP%20TABLE%20properties&page=2&limit=6");
    assert.equal(r.status, 200);
    const list = calls.find((c) => c.sql.includes("ORDER BY"));
    assert.ok(list.sql.includes("city = ?") && list.sql.includes("price_inr >= ?"));
    assert.ok(list.sql.includes("ORDER BY created_at DESC"), "unknown sort must fall back to newest");
    assert.ok(!/DROP/i.test(list.sql), "user input must never be concatenated into SQL");
    assert.deepEqual(list.params.slice(-2), [6, 6]); // limit 6, offset (page 2 - 1) * 6
});

test("GET /api/properties/:id validates the id and handles missing rows", async () => {
    assert.equal((await call("GET", "/api/properties/abc")).status, 400);
    assert.equal((await call("GET", "/api/properties/999")).status, 404);
    const ok = await call("GET", "/api/properties/1");
    assert.equal(ok.status, 200);
    assert.equal(ok.json.data.id, 1);
});

test("GET /api/properties/cities lists distinct cities", async () => {
    const r = await call("GET", "/api/properties/cities");
    assert.equal(r.status, 200);
    assert.deepEqual(r.json.data, ["Ranchi"]);
});

test("admin routes reject missing or invalid tokens", async () => {
    assert.equal((await call("POST", "/api/properties", { body: validProperty })).status, 401);
    assert.equal((await call("DELETE", "/api/properties/1")).status, 401);
    assert.equal((await call("GET", "/api/enquiries")).status, 401);
    assert.equal((await call("GET", "/api/enquiries", { token: "not-a-real-token" })).status, 401);
});

test("login rejects bad credentials", async () => {
    assert.equal((await call("POST", "/api/auth/login", { body: { email: ADMIN_EMAIL, password: "wrong-password" } })).status, 401);
    assert.equal((await call("POST", "/api/auth/login", { body: { email: "nobody@example.com", password: ADMIN_PASSWORD } })).status, 401);
    assert.equal((await call("POST", "/api/auth/login", { body: {} })).status, 400);
});

test("admin flow: login, create, validate, update-not-found, delete, inbox", async () => {
    const login = await call("POST", "/api/auth/login", { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
    assert.equal(login.status, 200);
    const token = login.json.token;
    assert.equal(typeof token, "string");

    const bad = await call("POST", "/api/properties", { token, body: { title: "x" } });
    assert.equal(bad.status, 400);
    assert.ok(Array.isArray(bad.json.details) && bad.json.details.length > 1);

    calls.length = 0;
    const created = await call("POST", "/api/properties", { token, body: validProperty });
    assert.equal(created.status, 201);
    assert.ok(calls.some((c) => c.sql.startsWith("INSERT INTO properties")));

    assert.equal((await call("PUT", "/api/properties/999", { token, body: validProperty })).status, 404);
    assert.equal((await call("DELETE", "/api/properties/3", { token })).status, 204);

    const inbox = await call("GET", "/api/enquiries", { token });
    assert.equal(inbox.status, 200);
    assert.equal(inbox.json.newCount, 1);
});

test("enquiries: validation, honeypot and storage", async () => {
    const bad = await call("POST", "/api/enquiries", { body: { name: "A", phone: "abc" } });
    assert.equal(bad.status, 400);

    calls.length = 0;
    const bot = await call("POST", "/api/enquiries", { body: { name: "Bot", phone: "9279750060", website: "http://spam.example" } });
    assert.equal(bot.status, 201);
    assert.ok(!calls.some((c) => c.sql.startsWith("INSERT")), "honeypot submissions must not be stored");

    const ghost = await call("POST", "/api/enquiries", { body: { name: "Asha Kumari", phone: "9279750060", property_id: 999 } });
    assert.equal(ghost.status, 400);

    calls.length = 0;
    const ok = await call("POST", "/api/enquiries", {
        body: { name: "Asha Kumari", phone: "+91 92797 50060", message: "Site visit?", property_id: 1 }
    });
    assert.equal(ok.status, 201);
    const insert = calls.find((c) => c.sql.startsWith("INSERT INTO enquiries"));
    assert.deepEqual(insert.params, [1, "Asha Kumari", "+91 92797 50060", "Site visit?"]);
});

test("serves the site, a friendly 404 page, and JSON 404/400 errors for the API", async () => {
    const home = await call("GET", "/");
    assert.equal(home.status, 200);
    assert.ok(home.text.includes("Lambodra"));

    assert.equal((await call("GET", "/properties")).status, 200); // clean URL -> properties.html

    const missing = await call("GET", "/no-such-page");
    assert.equal(missing.status, 404);
    assert.ok(missing.text.includes("Page not found"));

    const api404 = await call("GET", "/api/nope");
    assert.equal(api404.status, 404);
    assert.equal(api404.json.error, "Not found");

    const malformed = await call("POST", "/api/enquiries", { raw: "{bad json" });
    assert.equal(malformed.status, 400);
    assert.equal(malformed.json.error, "Invalid JSON body");
});
