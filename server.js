/* ==================================================================
   LOCAL SERVER  -  "npm start" runs this file (on Vercel this file is
   NOT used: Vercel runs api/index.js).
   ================================================================== */

const { loadConfig } = require("./server/config/config");   /* STEP 1 : settings (.env)        */
const { bootstrap } = require("./server/bootstrap");        /* STEP 2 : MongoDB + default Admin */
const { createApp } = require("./server/app");              /* STEP 3 : web server + API        */

async function main() {
    const cfg = loadConfig();

    console.log("Connecting to MongoDB...");
    const { mongo, store } = await bootstrap(cfg);
    console.log(`Connected. Database: ${cfg.mongoDb}`);

    const server = createApp(cfg, store);

    server.listen(cfg.port, () => {
        console.log(`Faletti's Hotel Security System running at http://localhost:${cfg.port}`);
    });

    async function shutdown() {
        console.log("\nShutting down...");
        server.close();
        await mongo.close();
        process.exit(0);
    }

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}

main().catch(err => {
    console.error("\nCould not start the server:\n", err.message);
    process.exit(1);
});
