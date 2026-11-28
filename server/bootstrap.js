/* ==================================================================
   BOOTSTRAP  -  connect to MongoDB and prepare it (used by BOTH
   the local server (server.js) and the Vercel function (api/index.js)).

   STEP 1 : connect to MongoDB            -> server/database/connection.js
   STEP 2 : create collections + indexes  -> server/database/collections.js
   STEP 3 : create the default Admin if there are no users yet
   ================================================================== */

const { connectMongo } = require("./database/connection");
const { createStore } = require("./database/collections");

async function bootstrap(cfg) {
    const mongo = await connectMongo(cfg);
    const store = createStore(mongo);
    await store.init();

    if ((await store.users.countDocuments({})) === 0) {
        try {
            await store.users.insertOne({
                name: cfg.adminName,
                email: cfg.adminEmail,
                password: cfg.adminPassword,
                role: "admin",
                createdAt: new Date()
            });
            console.log(`Default Admin created -> email: ${cfg.adminEmail}`);
        } catch (err) {
            /* Two servers started at the same moment: the other one already created it */
            if (!(err && err.code === 11000)) throw err;
        }
    }

    return { mongo, store };
}

module.exports = { bootstrap };
