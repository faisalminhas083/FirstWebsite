const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

/* STEP 1 of the startup: read settings from .env in the backend folder, or from Vercel Environment Variables (MongoDB default is in server/database/connection.js) */
const { DEFAULT_DATABASE_NAME } = require("../database/connection");

const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const DATA_DIR = path.join(PROJECT_ROOT, "data");

/* Minimal .env reader (no dependencies) */
function readEnvFile() {
    const file = path.join(PROJECT_ROOT, ".env");
    const out = {};
    if (!fs.existsSync(file)) return out;

    for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
        if (line.trim().startsWith("#")) continue;
        const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
        if (!m) continue;
        out[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
    return out;
}

/* If JWT_SECRET is not set, create one once and keep it in data/.jwt-secret */
function loadJwtSecret() {
    /* On Vercel the disk is read-only and every request may run on a different server,
       so the secret MUST come from the JWT_SECRET environment variable. */
    if (process.env.VERCEL) {
        throw new Error("JWT_SECRET is missing. Add it in Vercel -> Project -> Settings -> Environment Variables.");
    }

    const file = path.join(DATA_DIR, ".jwt-secret");
    if (fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim();

    const secret = crypto.randomBytes(48).toString("hex");
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(file, secret, { mode: 0o600 });
    return secret;
}

function loadConfig(overrides = {}) {
    const env = { ...readEnvFile(), ...process.env };

    return {
        port: Number(overrides.port ?? env.PORT ?? 3000),
        mongoUri: overrides.mongoUri || env.MONGODB_URI || "mongodb://127.0.0.1:27017",
        mongoDb: overrides.mongoDb || env.MONGODB_DB || DEFAULT_DATABASE_NAME,
        jwtSecret: overrides.jwtSecret || env.JWT_SECRET || loadJwtSecret(),
        tokenTtlHours: Number(overrides.tokenTtlHours ?? env.TOKEN_TTL_HOURS ?? 12),
        corsOrigin: overrides.corsOrigin ?? env.CORS_ORIGIN ?? "",
        frontendDir: path.resolve(PROJECT_ROOT, overrides.frontendDir ?? env.FRONTEND_DIR ?? "public"),
        adminName: env.ADMIN_NAME || "Admin",
        adminEmail: (env.ADMIN_EMAIL || "admin@faletti.com").toLowerCase(),
        adminPassword: env.ADMIN_PASSWORD || "Admin@123",
        rateLimitMax: Number(overrides.rateLimitMax ?? env.RATE_LIMIT_MAX ?? 20)
    };
}

module.exports = { loadConfig };
