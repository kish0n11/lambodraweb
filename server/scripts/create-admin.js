// Usage: set ADMIN_EMAIL and ADMIN_PASSWORD in .env, then:  npm run admin:create
// Re-running with the same email resets that admin's password.
const bcrypt = require("bcryptjs");
const { pool } = require("../db");

(async () => {
    const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || "";

    if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Set a valid ADMIN_EMAIL in .env");
    if (password.length < 10) throw new Error("ADMIN_PASSWORD must be at least 10 characters");

    const hash = await bcrypt.hash(password, 12);
    await pool.query(
        "INSERT INTO admins (email, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)",
        [email, hash]
    );
    console.log(`Admin ready: ${email}. Now remove ADMIN_PASSWORD from .env.`);
    await pool.end();
})().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
