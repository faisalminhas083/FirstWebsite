const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");

const { loadConfig } = require("../server/config/config");
const { createApp } = require("../server/app");
const { createStore } = require("../server/database/collections");
const { createFakeMongo } = require("./helpers/fakeMongo");

/* By default the tests use an in-memory stand-in for MongoDB.
   To run them against a real MongoDB, set TEST_MONGODB_URI
   (a temporary database is created and deleted afterwards). */
let mongo, realDb;

let server, base, adminToken, userToken;

async function api(method, path, { body, token } = {}) {
    const res = await fetch(base + path, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: body ? JSON.stringify(body) : undefined
    });
    return { status: res.status, data: await res.json().catch(() => ({})) };
}

const signupBody = (name, email, extra = {}) => ({
    name, email, password: "secret1",
    securityQuestion: "What is your favourite city?",
    securityAnswer: "Lahore",
    ...extra
});

before(async () => {
    const cfg = loadConfig({ port: 0, rateLimitMax: 1000, jwtSecret: "test-secret" });

    if (process.env.TEST_MONGODB_URI) {
        const { connectMongo } = require("../server/database/connection");
        realDb = "faletti_test_" + Date.now();
        mongo = await connectMongo({ mongoUri: process.env.TEST_MONGODB_URI, mongoDb: realDb });
    } else {
        mongo = createFakeMongo();
    }

    const store = createStore(mongo);
    await store.init();

    server = createApp(cfg, store);
    await new Promise(r => server.listen(0, r));
    base = `http://localhost:${server.address().port}`;
});

after(async () => {
    await new Promise(r => server.close(r));
    if (realDb) await mongo.db.dropDatabase();
    await mongo.close();
});

test("protected routes need a login", async () => {
    assert.equal((await api("GET", "/api/vehicles")).status, 401);
    assert.equal((await api("GET", "/api/gate-passes", { token: "bad.token.here" })).status, 401);
});

test("first signup becomes admin, public signup is then closed", async () => {
    assert.equal((await api("GET", "/api/auth/setup")).data.needsSetup, true);

    const a = await api("POST", "/api/auth/signup", { body: signupBody("Ali Khan", "ali@x.com") });
    assert.equal(a.status, 201);
    assert.equal(a.data.user.role, "admin");
    adminToken = a.data.token;

    assert.equal((await api("GET", "/api/auth/setup")).data.needsSetup, false);

    const b = await api("POST", "/api/auth/signup", { body: signupBody("Sara Noor", "sara@x.com") });
    assert.equal(b.status, 403);
});

test("signup validation", async () => {
    /* validation is checked before the "first user" rule only when no user exists,
       so check it through the admin create-user route instead */
    const r = await api("POST", "/api/users", { token: adminToken, body: { name: "X", email: "bad-email", password: "secret1" } });
    assert.equal(r.status, 400);
    const r2 = await api("POST", "/api/users", {
        token: adminToken, body: { name: "Valid Name", email: "v@x.com", password: "123" }
    });
    assert.equal(r2.status, 400);
});

test("admin creates users from the admin section", async () => {
    const mk = await api("POST", "/api/users", {
        token: adminToken, body: { name: "Sara Noor", email: "sara@x.com", password: "secret1" }
    });
    assert.equal(mk.status, 201);
    assert.equal(mk.data.user.role, "user");

    const login = await api("POST", "/api/auth/login", { body: { email: "sara@x.com", password: "secret1" } });
    userToken = login.data.token;
    assert.equal(login.data.user.role, "user");

    assert.equal((await api("POST", "/api/users", {
        token: adminToken, body: { name: "Sara Again", email: "SARA@x.com", password: "secret1" }
    })).status, 409);

    /* a normal user cannot create users */
    assert.equal((await api("POST", "/api/users", {
        token: userToken, body: { name: "Hacker", email: "h@x.com", password: "secret1", role: "admin" }
    })).status, 403);
});

test("login works and rejects wrong password", async () => {
    const ok = await api("POST", "/api/auth/login", { body: { email: "ali@x.com", password: "secret1" } });
    assert.equal(ok.status, 200);
    assert.ok(ok.data.token);

    const bad = await api("POST", "/api/auth/login", { body: { email: "ali@x.com", password: "nope123" } });
    assert.equal(bad.status, 401);

    const me = await api("GET", "/api/auth/me", { token: ok.data.token });
    assert.equal(me.data.user.email, "ali@x.com");
});

test("passwords are stored as plain text in the database", async () => {
    const doc = await mongo.db.collection("users").findOne({ email: "sara@x.com" });
    assert.equal(doc.password, "secret1");
    assert.equal(doc.passwordHash, undefined);
});

test("users list is admin only and never returns passwords", async () => {
    assert.equal((await api("GET", "/api/users", { token: userToken })).status, 403);
    const r = await api("GET", "/api/users", { token: adminToken });
    assert.equal(r.status, 200);
    assert.equal(r.data.total, 2);
    assert.equal(r.data.items[0].password, undefined);
});

test("forgot password: request goes to admin, admin sets new password", async () => {
    const req = await api("POST", "/api/auth/forgot/request", { body: { email: "sara@x.com", message: "I forgot it" } });
    assert.equal(req.status, 200);

    assert.equal((await api("GET", "/api/admin/password-requests", { token: userToken })).status, 403);
    const list = await api("GET", "/api/admin/password-requests", { token: adminToken });
    assert.equal(list.data.items.length, 1);

    const reset = await api("POST", `/api/admin/password-requests/${list.data.items[0].id}/reset`, {
        token: adminToken, body: { newPassword: "newpass1" }
    });
    assert.equal(reset.status, 200);

    assert.equal((await api("POST", "/api/auth/login", { body: { email: "sara@x.com", password: "secret1" } })).status, 401);
    assert.equal((await api("POST", "/api/auth/login", { body: { email: "sara@x.com", password: "newpass1" } })).status, 200);
});

test("gate passes: sequential numbers, validation, search, fetch one", async () => {
    const make = (person, type = "Outward") => api("POST", "/api/gate-passes", {
        token: adminToken,
        body: { person, cnic: "35202-1234567-1", phone: "0300-1234567", address: "12 Mall Road, Lahore", department: "Grand Ballroom", type, approvedBy: "Mr. Imran", items: "10 chairs" }
    });

    const p1 = await make("Royal Caterers");
    const p2 = await make("Sound Co", "Returnable");
    assert.equal(p1.status, 201);
    assert.equal(p1.data.id, "GP-000001");
    assert.equal(p2.data.id, "GP-000002");
    assert.equal(p1.data.createdBy, "Ali Khan");

    const bad = await api("POST", "/api/gate-passes", { token: adminToken, body: { person: "X", type: "Nope" } });
    assert.equal(bad.status, 400);

    /* CNIC / phone / address are saved and checked */
    assert.equal(p1.data.cnic, "35202-1234567-1");
    assert.equal(p1.data.phone, "0300-1234567");
    assert.equal(p1.data.address, "12 Mall Road, Lahore");

    const noDash = await api("POST", "/api/gate-passes", {
        token: adminToken,
        body: { person: "Temp", cnic: "3520212345671", phone: "+92 300 1234567", address: "Lahore", type: "Inward", approvedBy: "Mr. Imran", items: "box" }
    });
    assert.equal(noDash.status, 201);
    assert.equal(noDash.data.cnic, "35202-1234567-1", "CNIC without dashes is formatted");
    const badCnic = await api("POST", "/api/gate-passes", {
        token: adminToken,
        body: { person: "Temp", cnic: "123", phone: "0300-1234567", address: "Lahore", type: "Inward", approvedBy: "Mr. Imran", items: "box" }
    });
    assert.equal(badCnic.status, 400);
    const badPhone = await api("POST", "/api/gate-passes", {
        token: adminToken,
        body: { person: "Temp", cnic: "35202-1234567-1", phone: "abc", address: "Lahore", type: "Inward", approvedBy: "Mr. Imran", items: "box" }
    });
    assert.equal(badPhone.status, 400);
    const noAddr = await api("POST", "/api/gate-passes", {
        token: adminToken,
        body: { person: "Temp", cnic: "35202-1234567-1", phone: "0300-1234567", type: "Inward", approvedBy: "Mr. Imran", items: "box" }
    });
    assert.equal(noAddr.status, 400);
    assert.equal((await api("GET", "/api/gate-passes?search=1234567-1", { token: adminToken })).data.total, 3);

    const search = await api("GET", "/api/gate-passes?search=sound", { token: adminToken });
    assert.equal(search.data.total, 1);

    const byType = await api("GET", "/api/gate-passes?type=Outward", { token: adminToken });
    assert.equal(byType.data.total, 1);

    const one = await api("GET", "/api/gate-passes/GP-000002", { token: adminToken });
    assert.equal(one.data.person, "Sound Co");
    assert.equal((await api("GET", "/api/gate-passes/GP-000099", { token: adminToken })).status, 404);
});

test("vehicles: create and search by vehicle number / person", async () => {
    const add = (number, driver, movement) => api("POST", "/api/vehicles", {
        token: adminToken,
        body: { number, driver, type: "Car", movement, purpose: "Delivery" }
    });

    await add("lea-1111", "Ahmed", "In");
    await add("LEB-2222", "Bilal", "In");
    await add("LEA-3333", "Ahmed", "Out");

    const all = await api("GET", "/api/vehicles", { token: adminToken });
    assert.equal(all.data.total, 3);
    assert.equal(all.data.items[0].number, "LEA-1111");

    const person = await api("GET", "/api/vehicles?search=ahmed&by=person", { token: adminToken });
    assert.equal(person.data.total, 2);

    const veh = await api("GET", "/api/vehicles?search=leb&by=vehicle", { token: adminToken });
    assert.equal(veh.data.total, 1);

    const wrongField = await api("GET", "/api/vehicles?search=ahmed&by=vehicle", { token: adminToken });
    assert.equal(wrongField.data.total, 0);

    const literal = await api("GET", "/api/vehicles?search=.*", { token: adminToken });
    assert.equal(literal.data.total, 0, "regex characters must be matched literally");

    const bad = await api("POST", "/api/vehicles", { token: adminToken, body: { number: "X" } });
    assert.equal(bad.status, 400);
});

test("duties: create and search by name / employee ID", async () => {
    const add = (name, employeeId, location) => api("POST", "/api/duties", {
        token: adminToken,
        body: { name, employeeId, location, shift: "Morning" }
    });

    await add("Usman Ali", "EMP-101", "Main Gate");
    await add("Bilal Shah", "EMP-202", "Hotel Lobby");
    await add("Usman Tariq", "EMP-303", "Back Gate");

    assert.equal((await api("GET", "/api/duties?search=usman", { token: adminToken })).data.total, 2);
    assert.equal((await api("GET", "/api/duties?search=usman&by=id", { token: adminToken })).data.total, 0);
    assert.equal((await api("GET", "/api/duties?search=emp-202&by=id", { token: adminToken })).data.total, 1);
    assert.equal((await api("GET", "/api/duties?location=Main%20Gate", { token: adminToken })).data.total, 1);

    const bad = await api("POST", "/api/duties", {
        token: adminToken, body: { name: "Z", location: "Moon", shift: "Morning" }
    });
    assert.equal(bad.status, 400);
});

test("dashboard summary", async () => {
    const r = await api("GET", "/api/dashboard", { token: adminToken });
    assert.equal(r.data.gatePasses, 3);
    assert.equal(r.data.vehicleMovements, 3);
    assert.equal(r.data.employeesOnDuty, 3);
    assert.equal(r.data.vehiclesInside, 1);
    assert.equal(r.data.recentVehicles.length, 3);
    assert.equal(r.data.recentVehicles[0].number, "LEA-3333");
});

test("unknown routes and bad JSON", async () => {
    assert.equal((await api("GET", "/api/nope")).status, 404);
    assert.equal((await api("POST", "/api/vehicles")).status, 401);

    const res = await fetch(base + "/api/auth/login", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{not json"
    });
    assert.equal(res.status, 400);
});

test("static files are served and path traversal is blocked", async () => {
    const res = await fetch(base + "/../../etc/passwd");
    assert.notEqual(res.status, 200);
    const enc = await fetch(base + "/%2e%2e/%2e%2e/etc/passwd");
    assert.notEqual(enc.status, 200);
});
