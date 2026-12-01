// Tests the browser-side helpers in public/js/common.js without a browser.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = { console, document: { addEventListener() {}, getElementById: () => null, querySelectorAll: () => [] }, fetch() {} };
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "public", "js", "common.js"), "utf8"), ctx);
const L = ctx.L;

test("formatPrice uses Indian units", () => {
    assert.equal(L.formatPrice(22000000), "₹2.2 Cr");
    assert.equal(L.formatPrice(75000000), "₹7.5 Cr");
    assert.equal(L.formatPrice(12345678), "₹1.23 Cr");
    assert.equal(L.formatPrice(4500000), "₹45 Lakh");
    assert.equal(L.formatPrice(50000), "₹50,000");
    assert.equal(L.formatPrice("abc"), "—");
});

test("formatArea groups digits the Indian way", () => {
    assert.equal(L.formatArea(17422), "17,422");
});

test("escape neutralises HTML", () => {
    assert.equal(L.escape('<img src=x onerror="a">'), "&lt;img src=x onerror=&quot;a&quot;&gt;");
    assert.equal(L.escape(null), "");
});

test("cards escape API data and only show a badge for new/premium", () => {
    const base = { id: 1, location: "L", price_inr: 22000000, area_sqft: 7241, description: "d", image_url: null };
    const evil = L.propertyCard({ ...base, title: "<b>X</b>", status: "premium", facing: "Road" });
    assert.ok(!evil.includes("<b>X"), "title must be escaped");
    assert.ok(evil.includes("PREMIUM"));
    assert.ok(evil.includes("images/logo.png"), "falls back to the logo when there is no image");
    assert.ok(!L.propertyCard({ ...base, title: "T", status: "standard" }).includes('class="badge"'));
    assert.ok(L.featuredCard({ ...base, title: "T", status: "new" }).includes("NEW"));
});

test("third stat falls back to a generic label when facing is unknown", () => {
    // compared field by field: objects built inside the vm sandbox have a different prototype
    const known = L.thirdStat({ facing: "East" });
    assert.equal(known.value, "East");
    assert.equal(known.label, "Facing");
    const unknown = L.thirdStat({ facing: null });
    assert.equal(unknown.value, "Ready");
    assert.equal(unknown.label, "Investment");
});
