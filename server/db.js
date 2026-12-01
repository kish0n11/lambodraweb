const mysql = require("mysql2/promise");
const config = require("./config");

// A pool re-uses connections instead of opening one per request.
// pool.query (client-side escaping of "?" placeholders) is used so numeric LIMIT/OFFSET
// values work on every MySQL 8 version. Values are always passed as parameters, never
// concatenated into SQL.
const pool = mysql.createPool({
    ...config.db,
    waitForConnections: true,
    connectionLimit: config.poolSize,
    charset: "utf8mb4",
    decimalNumbers: true
});

module.exports = { pool };
