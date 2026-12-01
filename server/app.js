// Builds the Express app but does NOT start listening — that keeps it testable
// (see test/api.test.js) and usable by hosts that import the app (e.g. Vercel).
const path = require("path");
const express = require("express");
const helmet = require("helmet");

const config = require("./config");
const { pool } = require("./db");
const { notFound, errorHandler } = require("./middleware/errors");
const { asyncHandler } = require("./middleware/helpers");
const requestLogger = require("./middleware/logger");

const PUBLIC_DIR = path.join(__dirname, "..", "public");
const app = express();

app.disable("x-powered-by");
if (config.isProd) app.set("trust proxy", 1); // behind Render/Vercel: real client IP for rate limiting

// Security headers + a Content-Security-Policy that only allows what the site actually uses.
app.use(
    helmet({
        contentSecurityPolicy: {
            useDefaults: true,
            directives: {
                "img-src": ["'self'", "data:", "https:"],
                "frame-src": ["https://www.openstreetmap.org", "https://www.google.com"],
                // plain-http localhost breaks if the browser is told to upgrade requests
                "upgrade-insecure-requests": config.isProd ? [] : null
            }
        }
    })
);

app.use(requestLogger);
app.use(express.json({ limit: "20kb" }));

// API responses are dynamic (and some are private): never let browsers/proxies cache them.
app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

app.get(
    "/api/health",
    asyncHandler(async (req, res) => {
        await pool.query("SELECT 1");
        res.json({ status: "ok" });
    })
);
app.use("/api/auth", require("./routes/auth"));
app.use("/api/properties", require("./routes/properties"));
app.use("/api/enquiries", require("./routes/enquiries"));
app.use("/api", notFound);

// Static frontend. `extensions: html` lets /admin and /properties work without ".html".
app.use(express.static(PUBLIC_DIR, { extensions: ["html"], maxAge: config.isProd ? "1d" : 0 }));

// Friendly 404 page for anything else
app.use((req, res) => res.status(404).sendFile(path.join(PUBLIC_DIR, "404.html")));

app.use(errorHandler);

module.exports = app;
