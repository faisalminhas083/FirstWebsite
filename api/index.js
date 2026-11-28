/* ==================================================================
   VERCEL FUNCTION  -  every /api/... request arrives here
   (vercel.json rewrites /api/* to this file).

   Settings and the MongoDB connection are created once and reused
   while the function stays warm.
   ================================================================== */

const { loadConfig } = require("../server/config/config");
const { bootstrap } = require("../server/bootstrap");
const { createApiHandler } = require("../server/app");

let cfg = null;
let ready = null;
let handler = null;

async function getStore() {
    if (!ready) {
        ready = bootstrap(cfg).catch(err => {
            ready = null;                 /* try again on the next request */
            console.error(err.message);
            throw err;
        });
    }
    return (await ready).store;
}

module.exports = function (req, res) {
    try {
        if (!handler) {
            cfg = loadConfig();
            handler = createApiHandler(cfg, getStore);
        }
    } catch (err) {
        /* Missing settings (for example JWT_SECRET) -> readable message instead of a blank crash */
        console.error(err.message);
        res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
        res.end(JSON.stringify({ error: err.message }));
        return;
    }
    return handler(req, res);
};
