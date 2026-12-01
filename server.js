// Entry point for hosts that auto-detect an Express app by file name (e.g. Vercel).
// Locally, and on Render, use `npm start` / `npm run dev` (server/index.js) instead.
require("./server/config").assertConfig();
module.exports = require("./server/app");
