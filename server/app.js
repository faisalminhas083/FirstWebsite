/* ==================================================================
   REQUEST HANDLER  -  receives every request from the browser.
   Follow the STEP numbers: each request goes through them in order.
   createApiHandler() is shared by the local server and the Vercel function.
   ================================================================== */

const http = require("node:http");
const fs = require("node:fs");

const { buildRoutes } = require("./routes");
const { sendJson, readJson } = require("./utils/http");
const { HttpError } = require("./utils/errors");
const { serveStatic } = require("./static");

/* Safety headers added to every reply */
function setSecurityHeaders(res) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
}

/* Only used when the frontend is hosted at a different address (CORS_ORIGIN in .env) */
function setCors(cfg, res) {
    if (!cfg.corsOrigin) return;
    res.setHeader("Access-Control-Allow-Origin", cfg.corsOrigin);
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Max-Age", "86400");
    res.setHeader("Vary", "Origin");
}

/* Handles ONLY the /api/... requests. getStore() gives the MongoDB store
   (on Vercel it is created once and reused between requests). */
function createApiHandler(cfg, getStore) {

    /* The list of API addresses (see routes/index.js) */
    const router = buildRoutes();

    return async function handleApi(req, res) {
        try {

            /* STEP 1 : Add safety headers (and CORS if enabled) */
            setSecurityHeaders(res);
            setCors(cfg, res);

            const url = new URL(req.url, "http://localhost");
            const pathname = url.pathname;

            /* STEP 2 : Browser "pre-check" request -> just say OK */
            if (req.method === "OPTIONS") {
                res.writeHead(204).end();
                return;
            }

            /* STEP 3 : Find the matching API route */
            const found = router.match(req.method, pathname);

            if (!found) throw new HttpError(404, "API route not found.");
            if (found.methodNotAllowed) throw new HttpError(405, "Method not allowed.");

            /* STEP 4 : Build the "ctx" object that every handler receives
                        (request, settings, MongoDB store, URL params, query, body, user) */
            const ctx = {
                req, res, cfg,
                store: await getStore(),
                params: found.params,
                query: Object.fromEntries(url.searchParams),
                body: {},
                user: null,
                status: 200
            };

            /* STEP 5 : Read the JSON sent by the browser (POST only) */
            if (req.method === "POST") ctx.body = await readJson(req);

            /* STEP 6 : Run the route's handlers in order:
                        rate limit -> login check -> controller (the last one gives the reply) */
            let result;
            for (const handler of found.route.handlers) {
                result = await handler(ctx);
            }

            /* STEP 7 : Send the reply back as JSON */
            sendJson(res, ctx.status, result ?? {});

        } catch (err) {

            /* STEP 8 : Errors -> clear JSON message (known errors) or a generic 500 */
            if (err instanceof HttpError) {
                if (!res.headersSent) sendJson(res, err.status, { error: err.message });
                return;
            }

            console.error("Unexpected error:", err);
            if (!res.headersSent) sendJson(res, 500, { error: "Server error. Please check the server settings (MongoDB link, JWT_SECRET)." });
        }
    };
}

/* Local web server: API + (optionally) the website files from ../frontend.
   (On Vercel only the API runs here; the frontend is deployed as its own project.) */
function createApp(cfg, store) {
    const handleApi = createApiHandler(cfg, async () => store);

    return http.createServer((req, res) => {
        const pathname = new URL(req.url, "http://localhost").pathname;

        if (pathname.startsWith("/api/")) return handleApi(req, res);

        setSecurityHeaders(res);

        /* Optional convenience: if the ../frontend folder exists next to backend/, serve it too.
           When the frontend is hosted separately this is simply skipped. */
        if (!fs.existsSync(cfg.frontendDir)) {
            res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
            res.end(JSON.stringify({ error: "API only. The frontend is hosted separately." }));
            return;
        }
        serveStatic(req, res, pathname, cfg.frontendDir);
    });
}

module.exports = { createApp, createApiHandler };
