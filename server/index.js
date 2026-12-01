// Starts the HTTP server:  npm start  /  npm run dev
const config = require("./config");

try {
    config.assertConfig();
} catch (err) {
    console.error(err.message);
    process.exit(1);
}

const app = require("./app");
const { pool } = require("./db");

const server = app.listen(config.port, () =>
    console.log(`Lambodra running on http://localhost:${config.port} (${config.isProd ? "production" : "development"})`)
);

// graceful shutdown so in-flight requests finish and DB connections close
for (const signal of ["SIGINT", "SIGTERM"]) {
    process.on(signal, () => {
        server.close(async () => {
            await pool.end().catch(() => {});
            process.exit(0);
        });
    });
}
