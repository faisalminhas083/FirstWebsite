function createStore({ db, ObjectId }) {

    const store = {

        /* ---------- STEP 2.1 : THE COLLECTIONS ---------- */
        users: db.collection("users"),
        gatePasses: db.collection("gatePasses"),
        vehicles: db.collection("vehicles"),
        duties: db.collection("duties"),
        counters: db.collection("counters"),
        passwordRequests: db.collection("passwordRequests"),

        /* ---------- STEP 2.2 : TEXT -> ObjectId ---------- */
        toId(value) {
            try {
                return new ObjectId(String(value));
            } catch {
                return null;
            }
        },

        /* ---------- STEP 2.3 : INDEXES ---------- */
        async init() {
            await store.users.createIndex({ email: 1 }, { unique: true });
            await store.gatePasses.createIndex({ passNo: 1 }, { unique: true });
            await store.gatePasses.createIndex({ createdAt: 1 });
            await store.vehicles.createIndex({ number: 1 });
            await store.vehicles.createIndex({ driver: 1 });
            await store.vehicles.createIndex({ createdAt: 1 });
            await store.duties.createIndex({ name: 1 });
            await store.duties.createIndex({ employeeId: 1 });
            await store.duties.createIndex({ createdAt: 1 });
            await store.passwordRequests.createIndex({ status: 1, createdAt: -1 });
        },

        /* ---------- STEP 2.4 : NEXT GATE PASS NUMBER ---------- */
        async nextPassSeq() {
            const res = await store.counters.findOneAndUpdate(
                { _id: "gatePass" },
                { $inc: { seq: 1 } },
                { upsert: true, returnDocument: "after" }
            );
            const doc = res && res.value !== undefined ? res.value : res;
            return doc.seq;
        }
    };

    return store;
}

module.exports = { createStore };
