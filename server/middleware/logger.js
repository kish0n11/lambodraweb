// Minimal request log:  GET /api/properties 200 12ms   (silent in tests)
module.exports = function requestLogger(req, res, next) {
    if (process.env.NODE_ENV === "test") return next();
    const start = process.hrtime.bigint();
    res.on("finish", () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(0)}ms`);
    });
    next();
};
