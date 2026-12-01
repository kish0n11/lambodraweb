// Usage: npm run db:init        -> create database + tables
//        npm run db:seed        -> same, plus the two starter listings (only if table is empty)
//        npm run db:demo        -> same as db:seed, plus 8 made-up SAMPLE listings (local demos/screenshots only)
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
const { db } = require("../config");

(async () => {
    if (!/^[\w$]+$/.test(db.database)) throw new Error("DB_NAME may only contain letters, numbers, _ and $");
    const base = { host: db.host, port: db.port, user: db.user, password: db.password, ssl: db.ssl };

    try {
        const c = await mysql.createConnection(base);
        await c.query(`CREATE DATABASE IF NOT EXISTS \`${db.database}\` CHARACTER SET utf8mb4`);
        await c.end();
    } catch (err) {
        console.warn("Could not create the database (continuing; it may already exist):", err.message);
    }

    const conn = await mysql.createConnection({ ...base, database: db.database, multipleStatements: true });
    const read = (f) => fs.readFileSync(path.join(__dirname, "..", "..", "database", f), "utf8");

    await conn.query(read("schema.sql"));
    console.log("Tables ready.");
    const demo = process.argv.includes("--demo");
    if (process.argv.includes("--seed") || demo) {
        await conn.query(read("seed.sql"));
        console.log("Seed data inserted (skipped if properties already exist).");
    }
    if (demo) {
        await conn.query(read("demo.sql"));
        console.log("Sample listings inserted (skipped if they already exist). Don't use these on a live site.");
    }
    await conn.end();
})().catch((err) => {
    console.error("Database setup failed:", err.message);
    process.exit(1);
});
