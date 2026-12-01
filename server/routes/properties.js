const express = require("express");
const { pool } = require("../db");
const requireAuth = require("../middleware/auth");
const { asyncHandler, clampInt, escapeLike, parseId } = require("../middleware/helpers");
const { PROPERTY_STATUSES, PROPERTY_FIELDS, validateProperty } = require("../validators");

const router = express.Router();

// Whitelist: the client sends a key, never raw SQL.
const SORTS = {
    newest: "created_at DESC, id DESC",
    price_asc: "price_inr ASC, id ASC",
    price_desc: "price_inr DESC, id DESC",
    area_desc: "area_sqft DESC, id DESC"
};
const COLUMNS =
    "id, title, location, city, price_inr, area_sqft, facing, status, description, image_url, latitude, longitude, is_featured, created_at";

const serialize = (r) => ({
    ...r,
    price_inr: Number(r.price_inr),
    area_sqft: Number(r.area_sqft),
    latitude: r.latitude === null ? null : Number(r.latitude),
    longitude: r.longitude === null ? null : Number(r.longitude),
    is_featured: Boolean(r.is_featured)
});

// ---------- public routes ----------

// GET /api/properties?q=&city=&status=&minPrice=&maxPrice=&featured=1&sort=&page=&limit=
router.get(
    "/",
    asyncHandler(async (req, res) => {
        const page = clampInt(req.query.page, 1, 1, 100000);
        const limit = clampInt(req.query.limit, 10, 1, 100);
        const where = [];
        const params = [];

        if (typeof req.query.q === "string" && req.query.q.trim()) {
            const like = `%${escapeLike(req.query.q.trim().slice(0, 80))}%`;
            where.push("(title LIKE ? OR location LIKE ? OR description LIKE ?)");
            params.push(like, like, like);
        }
        if (typeof req.query.city === "string" && req.query.city) {
            where.push("city = ?");
            params.push(req.query.city);
        }
        if (PROPERTY_STATUSES.includes(req.query.status)) {
            where.push("status = ?");
            params.push(req.query.status);
        }
        const minPrice = clampInt(req.query.minPrice, null, 0, 1e12);
        const maxPrice = clampInt(req.query.maxPrice, null, 0, 1e12);
        if (minPrice !== null) { where.push("price_inr >= ?"); params.push(minPrice); }
        if (maxPrice !== null) { where.push("price_inr <= ?"); params.push(maxPrice); }
        if (req.query.featured === "1") where.push("is_featured = 1");

        const whereSql = where.length ? "WHERE " + where.join(" AND ") : "";
        const orderSql = SORTS[req.query.sort] || SORTS.newest;

        const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM properties ${whereSql}`, params);
        const [rows] = await pool.query(
            `SELECT ${COLUMNS} FROM properties ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`,
            [...params, limit, (page - 1) * limit]
        );

        res.json({
            data: rows.map(serialize),
            meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
        });
    })
);

// GET /api/properties/cities  (must be declared before "/:id")
router.get(
    "/cities",
    asyncHandler(async (req, res) => {
        const [rows] = await pool.query("SELECT DISTINCT city FROM properties ORDER BY city");
        res.json({ data: rows.map((r) => r.city) });
    })
);

router.get(
    "/:id",
    asyncHandler(async (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Invalid property id" });
        const [rows] = await pool.query(`SELECT ${COLUMNS} FROM properties WHERE id = ?`, [id]);
        if (!rows.length) return res.status(404).json({ error: "Property not found" });
        res.json({ data: serialize(rows[0]) });
    })
);

// ---------- admin routes (JWT required) ----------

router.post(
    "/",
    requireAuth,
    asyncHandler(async (req, res) => {
        const { errors, value } = validateProperty(req.body);
        if (errors.length) return res.status(400).json({ error: "Validation failed", details: errors });

        const [result] = await pool.query(
            `INSERT INTO properties (${PROPERTY_FIELDS.join(", ")}) VALUES (${PROPERTY_FIELDS.map(() => "?").join(", ")})`,
            PROPERTY_FIELDS.map((f) => value[f] ?? null)
        );
        const [rows] = await pool.query(`SELECT ${COLUMNS} FROM properties WHERE id = ?`, [result.insertId]);
        res.status(201).json({ data: serialize(rows[0]) });
    })
);

router.put(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Invalid property id" });
        const { errors, value } = validateProperty(req.body);
        if (errors.length) return res.status(400).json({ error: "Validation failed", details: errors });

        const [exists] = await pool.query("SELECT id FROM properties WHERE id = ?", [id]);
        if (!exists.length) return res.status(404).json({ error: "Property not found" });

        await pool.query(`UPDATE properties SET ${PROPERTY_FIELDS.map((f) => `${f} = ?`).join(", ")} WHERE id = ?`, [
            ...PROPERTY_FIELDS.map((f) => value[f] ?? null),
            id
        ]);
        const [rows] = await pool.query(`SELECT ${COLUMNS} FROM properties WHERE id = ?`, [id]);
        res.json({ data: serialize(rows[0]) });
    })
);

router.delete(
    "/:id",
    requireAuth,
    asyncHandler(async (req, res) => {
        const id = parseId(req.params.id);
        if (!id) return res.status(400).json({ error: "Invalid property id" });
        const [result] = await pool.query("DELETE FROM properties WHERE id = ?", [id]);
        if (!result.affectedRows) return res.status(404).json({ error: "Property not found" });
        res.status(204).end();
    })
);

module.exports = router;
