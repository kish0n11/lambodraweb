const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const rateLimit = require("express-rate-limit");

const config = require("../config");
const { pool } = require("../db");
const { asyncHandler } = require("../middleware/helpers");

const router = express.Router();

// Brute-force protection: 10 failed attempts per 15 minutes per IP.
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: "Too many login attempts. Try again in 15 minutes." }
});

// Compared against when the email is unknown, so response time doesn't reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 12);

// POST /api/auth/login  { email, password } -> { token }
router.post(
    "/login",
    loginLimiter,
    asyncHandler(async (req, res) => {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";
        if (!email || !password) return res.status(400).json({ error: "Email and password are required" });

        const [rows] = await pool.query("SELECT id, email, password_hash FROM admins WHERE email = ?", [email]);
        const admin = rows[0];
        const ok = await bcrypt.compare(password, admin ? admin.password_hash : DUMMY_HASH);
        if (!admin || !ok) return res.status(401).json({ error: "Invalid email or password" });

        const token = jwt.sign({ sub: admin.id, email: admin.email }, config.jwtSecret, {
            algorithm: "HS256",
            expiresIn: config.jwtExpiresIn
        });
        res.json({ token });
    })
);

module.exports = router;
