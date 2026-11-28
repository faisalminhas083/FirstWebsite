/* GATE PASS CONTROLLER - list, open one, create.
   Data is saved in the MongoDB "gatePasses" collection. */

const { PASS_TYPES } = require("../config/constants");
const { HttpError } = require("../utils/errors");
const v = require("../utils/validate");
const { contains, runList } = require("../utils/query");

const passNumber = seq => "GP-" + String(seq).padStart(6, "0");

function toApi(d) {
    return {
        id: d.passNo,
        person: d.person,
        cnic: d.cnic || "",
        phone: d.phone || "",
        address: d.address || "",
        department: d.department,
        type: d.type,
        approvedBy: d.approvedBy,
        items: d.items,
        createdBy: d.createdByName || null,
        createdAt: d.createdAt.toISOString()
    };
}

/* GET /api/gate-passes?search=&type=&limit=&offset=&order=asc|desc */
async function list(ctx) {
    const { search = "", type = "" } = ctx.query;
    const filter = {};

    /* STEP 1 : Build the search filter (text search + pass type) */
    if (search.trim()) {
        const rx = contains(search.trim());
        filter.$or = [
            { person: rx }, { department: rx }, { items: rx },
            { approvedBy: rx }, { passNo: rx },
            { cnic: rx }, { phone: rx }, { address: rx }
        ];
    }

    if (PASS_TYPES.includes(type)) filter.type = type;

    /* STEP 2 : Ask MongoDB for the records, then STEP 3 : send them back */
    const { total, rows } = await runList(ctx.store.gatePasses, filter, ctx.query);
    return { items: rows.map(toApi), total };
}

/* GET /api/gate-passes/:id   (id like GP-000012 or 12) */
async function getOne(ctx) {
    const digits = String(ctx.params.id).replace(/^GP-/i, "");
    const doc = /^\d{1,9}$/.test(digits)
        ? await ctx.store.gatePasses.findOne({ passNo: passNumber(parseInt(digits, 10)) })
        : null;

    if (!doc) throw new HttpError(404, "Gate pass not found.");
    return toApi(doc);
}

/* POST /api/gate-passes */
async function create(ctx) {
    const b = ctx.body;

    /* STEP 1 : Check what the user typed */
    const person = v.text(b, "person", "Person / company name", { max: 150 });
    const cnic = v.cnic(b);
    const phone = v.phone(b);
    const address = v.text(b, "address", "Address", { max: 300 });
    const department = v.text(b, "department", "Purpose / hall", { max: 150, required: false });
    const type = v.oneOf(b, "type", "Gate pass type", PASS_TYPES);
    const approvedBy = v.text(b, "approvedBy", "Approved by", { max: 100 });
    const items = v.text(b, "items", "Items description", { max: 2000 });

    /* STEP 2 : Get the next sequential number (GP-000001, GP-000002 ...) */
    const seq = await ctx.store.nextPassSeq();

    /* STEP 3 : Build the gate pass record */

    const doc = {
        seq,
        passNo: passNumber(seq),
        person, cnic, phone, address, department, type, approvedBy, items,
        createdBy: ctx.user._id,
        createdByName: ctx.user.name,
        createdAt: new Date()
    };

    /* STEP 4 : Save to MongoDB, STEP 5 : send the saved pass back */
    await ctx.store.gatePasses.insertOne(doc);

    ctx.status = 201;
    return toApi(doc);
}

module.exports = { list, getOne, create };
