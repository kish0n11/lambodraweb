const express = require("express");
const rateLimit = require("express-rate-limit");
const { pool } = require("../db");
const requireAuth = require("../middleware/auth");
const { asyncHandler, clampInt, parseId } = require("../middleware/helpers");
const { ENQUIRY_STATUSES, validateEnquiry } = require("../validators");

const router = express.Router();

// Public form: limit spam to 10 submissions / 15 min / IP.
const enquiryLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many enquiries from this device. Please try again later." }
});

// POST /api/enquiries  (public)
router.post(
    "/",
    enquiryLimiter,
    asyncHandler(async (req, res) => {
        const body = req.body || {};

        // Honeypot: real users never see this field; bots fill it. Pretend success, store nothing.
        if (typeof body.website === "string" && body.website.trim() !== "") {
            return res.status(201).json({ message: "Enquiry received" });
        }

        const { errors, value } = validateEnquiry(body);
        if (errors.length) return res.status(400).json({ error: errors[0], details: errors });

        if (value.propertyId) {
            const [rows] = await pool.query("SELECT id FROM properties WHERE id = ?", [value.propertyId]);
            if (!rows.length) return res.status(400).json({ error: "That property no longer exists." });
        }

        await pool.query("INSERT INTO enquiries (property_id, name, phone, message) VALUES (?, ?, ?, ?)", [
            value.propertyId, value.name, value.phone, value.message
        ]);
        res.status(201).json({ message: "Enquiry received" });
    })
);

// ---------- admin routes ----------

// GET /api/enquiries?status=&page=&limit=
router.get(
    "/",
    requireAuth,
    asyncHandler(async (req, res) => {
        const page = clampInt(req.query.page, 1, 1, 100000);
        const limit = clampInt(req.query.limit, 20, 1, 100);
        const where = ENQUIRY_STATUSES.includes(req.query.status) ? "WHERE e.status = ?" : "";
        const params = where ? [req.query.status] : [];

        const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM enquiries e ${where}`, params);
        const [[{ newCount }]] = await pool.query("SELECT COUNT(*) AS newCount FROM enquiries WHERE status = 'new'");
        const [rows] = await pool.query(
            `SELECT e.id, e.name, e.phone, e.message, e.status, e.created_at, e.property_id, p.title AS property_title
             FROM enquiries e LEFT JOIN properties p ON p.id = e.property_id
             ${where} ORDER BY e.created_at DESC, e.id DESC LIMIT ? OFFSET ?`,
            [...params, limit, (page - 1) * limit]
        );
        res.json({ data: rows, newCount, meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
    })
);

// PATCH /api/enquiries/:id  { status }
router.patch(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Invalid enquiry id" });
        if (!ENQUIRY_STATUSES.includes(req.body.status)) {
            return res.status(400).json({ error: "Status must be new, contacted or closed" });
        }
        const [exists] = await pool.query("SELECT id FROM enquiries WHERE id = ?", [id]);
        if (!exists.length) return res.status(404).json({ error: "Enquiry not found" });
        await pool.query("UPDATE enquiries SET status = ? WHERE id = ?", [req.body.status, id]);
        res.json({ message: "Updated" });
    })
);

router.delete(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Invalid enquiry id" });
        const [result] = await pool.query("DELETE FROM enquiries WHERE id = ?", [id]);
        if (!result.affectedRows) return res.status(404).json({ error: "Enquiry not found" });
        res.status(204).end();
    })
);

module.exports = router;
