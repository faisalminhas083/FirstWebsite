const { HttpError } = require("../utils/errors");

const WINDOW_MS = 15 * 60 * 1000;

/* Simple in-memory limiter: max attempts per IP per route per 15 minutes */
function rateLimit(name) {
    const hits = new Map();

    return function limiter(ctx) {
        /* Behind Vercel the real visitor address is in x-forwarded-for */
        const forwarded = process.env.VERCEL ? String(ctx.req.headers["x-forwarded-for"] || "").split(",")[0].trim() : "";
        const ip = forwarded || ctx.req.socket.remoteAddress || "unknown";
        const key = `${name}:${ip}`;
        const now = Date.now();

        const entry = hits.get(key);
        if (!entry || entry.resetAt < now) {
            hits.set(key, { count: 1, resetAt: now + WINDOW_MS });
            return;
        }

        entry.count += 1;
        if (entry.count > ctx.cfg.rateLimitMax) {
            throw new HttpError(429, "Too many attempts. Please try again later.");
        }
    };
}

module.exports = { rateLimit };
