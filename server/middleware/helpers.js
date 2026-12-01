// Express 4 does not catch rejected promises — this wrapper forwards them to the error handler.
exports.asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Parse an integer query param with bounds + default (never trust req.query).
exports.clampInt = (value, fallback, min, max) => {
    const n = Number.parseInt(value, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(Math.max(n, min), max);
};

// Escape LIKE wildcards so a search for "50%" is literal.
exports.escapeLike = (s) => String(s).replace(/[\\%_]/g, (c) => "\\" + c);

exports.parseId = (value) => {
    const n = Number(value);
    return Number.isInteger(n) && n > 0 ? n : null;
};
