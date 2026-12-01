const jwt = require("jsonwebtoken");
const config = require("../config");

// Protects admin-only routes. Expects:  Authorization: Bearer <token>
module.exports = function requireAuth(req, res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({ error: "Authentication required" });
    }
    try {
        req.admin = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
        next();
    } catch (err) {
        res.status(401).json({ error: "Invalid or expired token" });
    }
};
