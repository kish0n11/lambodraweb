const test = require("node:test");
const assert = require("node:assert/strict");
const { validateProperty, validateEnquiry } = require("../server/validators");

const good = {
    title: "Kanke Road Plot", location: "Kanke Road, Ranchi", city: "Ranchi",
    price_inr: 4500000, area_sqft: 1800
};

test("a minimal valid property passes and gets defaults", () => {
    const { errors, value } = validateProperty(good);
    assert.deepEqual(errors, []);
    assert.equal(value.status, "standard");
    assert.equal(value.is_featured, 0);
    assert.equal(value.latitude, null);
    assert.equal(value.facing, null);
});

test("trims text and converts numeric strings from the admin form", () => {
    const { errors, value } = validateProperty({ ...good, title: "  Plot A  ", price_inr: "4500000", latitude: "23.4", longitude: "85.3", is_featured: true });
    assert.deepEqual(errors, []);
    assert.equal(value.title, "Plot A");
    assert.equal(value.price_inr, 4500000);
    assert.equal(value.latitude, 23.4);
    assert.equal(value.is_featured, 1);
});

test("rejects missing and out-of-range fields", () => {
    const { errors } = validateProperty({ title: "ab", price_inr: -1, area_sqft: "x", status: "bad" });
    assert.ok(errors.length >= 6, errors.join(" | "));
    assert.ok(validateProperty({ ...good, price_inr: null }).errors.length === 1);
    assert.ok(validateProperty({ ...good, price_inr: 1.5 }).errors.length === 1);
});

test("image must be a local images/ path or https URL", () => {
    for (const ok of ["images/a.jpg", "https://example.com/a.png"]) {
        assert.deepEqual(validateProperty({ ...good, image_url: ok }).errors, [], ok);
    }
    for (const bad of ["javascript:alert(1)", "data:text/html;base64,AAA", "http://insecure.com/a.jpg", "images/../secret.jpg", "/etc/passwd"]) {
        assert.equal(validateProperty({ ...good, image_url: bad }).errors.length, 1, bad);
    }
});

test("latitude and longitude must come as a valid pair", () => {
    assert.equal(validateProperty({ ...good, latitude: 23 }).errors.length, 1);
    assert.equal(validateProperty({ ...good, latitude: 123, longitude: 85 }).errors.length, 1);
    assert.deepEqual(validateProperty({ ...good, latitude: 23.3, longitude: 85.3 }).errors, []);
});

test("enquiry: valid input, trimming, optional property", () => {
    const { errors, value } = validateEnquiry({ name: "  Asha Kumari ", phone: "+91 92797 50060", message: "  Site visit?  ", property_id: "4" });
    assert.deepEqual(errors, []);
    assert.deepEqual(value, { name: "Asha Kumari", phone: "+91 92797 50060", message: "Site visit?", propertyId: 4 });
    assert.equal(validateEnquiry({ name: "Asha", phone: "9279750060" }).value.propertyId, null);
    assert.equal(validateEnquiry({ name: "Asha", phone: "9279750060" }).value.message, null);
});

test("enquiry: rejects bad name, phone, message and property id", () => {
    assert.equal(validateEnquiry({ name: "A", phone: "9279750060" }).errors.length, 1);
    assert.equal(validateEnquiry({ name: "Asha", phone: "abc" }).errors.length, 1);
    assert.equal(validateEnquiry({ name: "Asha", phone: "9279750060", message: "x".repeat(1001) }).errors.length, 1);
    assert.equal(validateEnquiry({ name: "Asha", phone: "9279750060", property_id: "abc" }).errors.length, 1);
    assert.equal(validateEnquiry({}).errors.length, 2);
});
