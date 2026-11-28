/* ==================================================================
   DATABASE - STEP 1: MONGODB CONNECTION

   Keep credentials in .env (or the Vercel Environment Variables) (MONGODB_URI), never in this file.
   The MongoDB Node.js driver automatically enables TLS for mongodb+srv.
   ================================================================== */

const DEFAULT_DATABASE_NAME = "faletti_security";

function safeMongoTarget(uri) {
    try {
        const parsed = new URL(uri);
        return `${parsed.protocol}//${parsed.hostname}${parsed.pathname}`;
    } catch {
        return "the configured MongoDB server";
    }
}

async function connectMongo(cfg) {
    let driver;
    try {
        driver = require("mongodb");
    } catch {
        throw new Error('The "mongodb" package is not installed. Run "npm install" in the project folder.');
    }

    if (!cfg.mongoUri) {
        throw new Error("MONGODB_URI is missing. Add it to .env (or the Vercel Environment Variables) before starting the server.");
    }

    const client = new driver.MongoClient(cfg.mongoUri, {
        serverSelectionTimeoutMS: 15000,
        connectTimeoutMS: 15000,
        appName: "Faletti-Security-System"
    });

    try {
        await client.connect();
        const db = client.db(cfg.mongoDb || DEFAULT_DATABASE_NAME);
        await db.command({ ping: 1 });

        return {
            db,
            ObjectId: driver.ObjectId,
            close: () => client.close()
        };
    } catch (err) {
        await client.close().catch(() => {});
        const target = safeMongoTarget(cfg.mongoUri);
        throw new Error(
            `MongoDB connection failed (${target}). ${err.name || "Error"}: ${err.message}
` +
            "Check Atlas cluster status, Network Access IP allowlist, database username/password, and the MONGODB_URI in .env (or the Vercel Environment Variables)."
        );
    }
}

module.exports = { connectMongo, DEFAULT_DATABASE_NAME };
