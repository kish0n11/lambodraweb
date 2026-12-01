// Input validation kept separate from the routes so it can be unit-tested without a server.

const PROPERTY_STATUSES = ["new", "premium", "standard"];
const ENQUIRY_STATUSES = ["new", "contacted", "closed"];
const PHONE_RE = /^\+?[0-9\s-]{8,15}$/;
// only our own images/ folder or an https URL — blocks javascript: and data: URLs
const IMAGE_RE = /^(https:\/\/\S+|images\/[\w./-]+)$/i;

const PROPERTY_FIELDS = [
    "title", "location", "city", "price_inr", "area_sqft", "facing",
    "status", "description", "image_url", "latitude", "longitude", "is_featured"
];

function validateProperty(body = {}) {
    const errors = [];
    const v = {};

    const str = (key, label, min, max, required = true) => {
        const raw = body[key];
        const s = typeof raw === "string" ? raw.trim() : "";
        if (!s) {
            if (required) errors.push(`${label} is required.`);
            v[key] = null;
        } else if (s.length < min || s.length > max) {
            errors.push(`${label} must be ${min}-${max} characters.`);
        } else v[key] = s;
    };
    const int = (key, label, max) => {
        const n = Number(body[key]);
        if (body[key] === null || body[key] === "" || !Number.isSafeInteger(n) || n < 1 || n > max) {
            errors.push(`${label} must be a whole number between 1 and ${max.toLocaleString("en-IN")}.`);
        } else v[key] = n;
    };

    str("title", "Title", 3, 120);
    str("location", "Location", 2, 160);
    str("city", "City", 2, 60);
    int("price_inr", "Price", 1e12);
    int("area_sqft", "Area", 1e8);
    str("facing", "Facing", 1, 30, false);
    str("description", "Description", 1, 1000, false);

    v.status = body.status === undefined || body.status === "" ? "standard" : body.status;
    if (!PROPERTY_STATUSES.includes(v.status)) errors.push("Status must be new, premium or standard.");

    str("image_url", "Image", 1, 255, false);
    if (v.image_url && (!IMAGE_RE.test(v.image_url) || v.image_url.includes(".."))) {
        errors.push("Image must be an https:// URL or a path like images/plot.jpg.");
    }

    const has = (x) => x !== null && x !== undefined && x !== "";
    const hasLat = has(body.latitude);
    const hasLng = has(body.longitude);
    if (hasLat !== hasLng) {
        errors.push("Provide both latitude and longitude, or neither.");
    } else if (hasLat) {
        const lat = Number(body.latitude);
        const lng = Number(body.longitude);
        if (!(lat >= -90 && lat <= 90) || !(lng >= -180 && lng <= 180)) {
            errors.push("Latitude/longitude are out of range.");
        } else {
            v.latitude = lat;
            v.longitude = lng;
        }
    } else {
        v.latitude = null;
        v.longitude = null;
    }

    v.is_featured = body.is_featured === true || body.is_featured === 1 ? 1 : 0;
    return { errors, value: v };
}

function validateEnquiry(body = {}) {
    const errors = [];
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (name.length < 2 || name.length > 100) errors.push("Name must be 2-100 characters.");
    if (!PHONE_RE.test(phone)) errors.push("Enter a valid phone number.");
    if (message.length > 1000) errors.push("Message is too long (max 1000 characters).");

    let propertyId = null;
    if (body.property_id !== null && body.property_id !== undefined && body.property_id !== "") {
        const n = Number(body.property_id);
        if (Number.isInteger(n) && n > 0) propertyId = n;
        else errors.push("Invalid property.");
    }
    return { errors, value: { name, phone, message: message || null, propertyId } };
}

module.exports = {
    PROPERTY_STATUSES, ENQUIRY_STATUSES, PHONE_RE, PROPERTY_FIELDS,
    validateProperty, validateEnquiry
};
