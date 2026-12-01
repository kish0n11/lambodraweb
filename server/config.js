require("dotenv").config();

const config = {
    isProd: process.env.NODE_ENV === "production",
    port: Number(process.env.PORT) || 3000,
    jwtSecret: process.env.JWT_SECRET || "",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
    poolSize: Number(process.env.DB_POOL_SIZE) || 10,
    db: {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || "root",
        password: process.env.DB_PASSWORD || "",
        database: process.env.DB_NAME || "lambodra",
        ssl:
            process.env.DB_SSL === "true"
                ? {
                      minVersion: "TLSv1.2",
                      rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== "false"
                  }
                : undefined
    },
    // Fail fast with a readable message instead of a confusing crash later.
    assertConfig() {
        if (config.jwtSecret.length < 32) {
            throw new Error("JWT_SECRET is missing or shorter than 32 characters. See .env.example.");
        }
    }
};

module.exports = config;
