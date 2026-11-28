/* A tiny in-memory stand-in for the parts of the MongoDB driver this project uses.
   It lets the test suite run without a MongoDB server.
   (To test against real MongoDB instead, set TEST_MONGODB_URI - see README.) */

let counter = 1;

class FakeObjectId {
    constructor(value) {
        if (value === undefined) {
            this.hex = String(counter++).padStart(24, "0");
        } else if (value instanceof FakeObjectId) {
            this.hex = value.hex;
        } else if (/^[0-9a-f]{24}$/i.test(String(value))) {
            this.hex = String(value).toLowerCase();
        } else {
            throw new Error("Argument passed in must be a valid ObjectId");
        }
    }
    toString() { return this.hex; }
    toHexString() { return this.hex; }
}

const isId = v => v instanceof FakeObjectId;

function same(a, b) {
    if (isId(a) || isId(b)) return String(a) === String(b);
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    return a === b;
}

function matches(doc, filter) {
    return Object.entries(filter).every(([key, cond]) => {
        if (key === "$or") return cond.some(f => matches(doc, f));
        if (key === "$and") return cond.every(f => matches(doc, f));

        const value = doc[key];

        if (cond && typeof cond === "object" && !isId(cond) && !(cond instanceof Date) && "$regex" in cond) {
            return new RegExp(cond.$regex, cond.$options || "").test(String(value ?? ""));
        }

        if (cond && typeof cond === "object" && !isId(cond) && !(cond instanceof Date) && "$ne" in cond) {
            return !same(value, cond.$ne);
        }

        return same(value, cond);
    });
}

function compare(a, b) {
    if (a instanceof Date) a = a.getTime();
    if (b instanceof Date) b = b.getTime();
    if (isId(a)) a = a.hex;
    if (isId(b)) b = b.hex;
    return a < b ? -1 : a > b ? 1 : 0;
}

class Cursor {
    constructor(docs) { this.docs = docs; }
    sort(spec) {
        const keys = Object.entries(spec);
        this.docs = [...this.docs].sort((x, y) => {
            for (const [k, dir] of keys) {
                const c = compare(x[k], y[k]);
                if (c) return c * dir;
            }
            return 0;
        });
        return this;
    }
    skip(n) { this.docs = this.docs.slice(n); return this; }
    limit(n) { this.docs = this.docs.slice(0, n); return this; }
    async toArray() { return this.docs.map(d => ({ ...d })); }
}

class FakeCollection {
    constructor() { this.docs = []; this.unique = []; }

    async createIndex(spec, opts = {}) {
        if (opts.unique) this.unique.push(Object.keys(spec)[0]);
        return "index";
    }

    async insertOne(doc) {
        for (const key of this.unique) {
            if (this.docs.some(d => same(d[key], doc[key]))) {
                const err = new Error("E11000 duplicate key error");
                err.code = 11000;
                throw err;
            }
        }
        const _id = doc._id || new FakeObjectId();
        this.docs.push({ ...doc, _id });
        return { insertedId: _id };
    }

    async findOne(filter = {}) {
        const d = this.docs.find(x => matches(x, filter));
        return d ? { ...d } : null;
    }

    find(filter = {}) { return new Cursor(this.docs.filter(d => matches(d, filter))); }

    async countDocuments(filter = {}) { return this.docs.filter(d => matches(d, filter)).length; }

    async updateOne(filter, update) {
        const d = this.docs.find(x => matches(x, filter));
        if (!d) return { matchedCount: 0, modifiedCount: 0 };
        Object.assign(d, update.$set || {});
        return { matchedCount: 1, modifiedCount: 1 };
    }

    async updateMany(filter, update) {
        const hit = this.docs.filter(x => matches(x, filter));
        hit.forEach(d => Object.assign(d, update.$set || {}));
        return { matchedCount: hit.length, modifiedCount: hit.length };
    }

    async findOneAndUpdate(filter, update, opts = {}) {
        let d = this.docs.find(x => matches(x, filter));
        if (!d && opts.upsert) {
            d = { ...filter };
            this.docs.push(d);
        }
        if (!d) return null;
        for (const [k, n] of Object.entries(update.$inc || {})) d[k] = (d[k] || 0) + n;
        return { ...d };
    }
}

function createFakeMongo() {
    const collections = {};
    return {
        db: { collection: name => (collections[name] ||= new FakeCollection()) },
        ObjectId: FakeObjectId,
        close: async () => {}
    };
}

module.exports = { createFakeMongo };
