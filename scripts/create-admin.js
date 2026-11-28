/* ==================================================================
   CREATE / PROMOTE AN ADMIN FROM THE COMMAND LINE

   Usage (in the project folder):
     npm run create-admin -- "Full Name" email@example.com password123

   - If the email does not exist  -> a new Admin account is created.
   - If the email already exists  -> that account becomes Admin and its password is changed.
   ================================================================== */

const { loadConfig } = require("../server/config/config");
const { connectMongo } = require("../server/database/connection");
const { createStore } = require("../server/database/collections");

async function main() {
    const [name, emailRaw, password] = process.argv.slice(2);

    if (!name || !emailRaw || !password) {
        console.log('Usage: npm run create-admin -- "Full Name" email@example.com password123');
        process.exit(1);
    }
    if (name.length < 2 || password.length < 6 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
        console.log("Name needs 2+ characters, password 6+ characters, and the email must be valid.");
        process.exit(1);
    }

    const email = emailRaw.trim().toLowerCase();
    const mongo = await connectMongo(loadConfig());
    const store = createStore(mongo);
    await store.init();

    const existing = await store.users.findOne({ email });
    if (existing) {
        await store.users.updateOne({ _id: existing._id }, { $set: { role: "admin", password } });
        console.log(`Existing account ${email} is now an Admin (password updated).`);
    } else {
        await store.users.insertOne({ name: name.trim(), email, password, role: "admin", createdAt: new Date() });
        console.log(`Admin account created: ${email}`);
    }

    await mongo.close();
}

main().catch(err => { console.error(err.message); process.exit(1); });
