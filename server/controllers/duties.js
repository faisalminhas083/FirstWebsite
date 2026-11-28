/* EMPLOYEE DUTY CONTROLLER - list/search and create duty records.
   Data is saved in the MongoDB "duties" collection. */

const { DUTY_LOCATIONS, SHIFTS } = require("../config/constants");
const v = require("../utils/validate");
const { contains, runList } = require("../utils/query");

function toApi(d) {
    return {
        id: String(d._id),
        name: d.name,
        employeeId: d.employeeId,
        location: d.location,
        shift: d.shift,
        createdBy: d.createdByName || null,
        createdAt: d.createdAt.toISOString()
    };
}

/* GET /api/duties?search=&by=all|name|id&location=&shift=&limit=&offset=&order= */
async function list(ctx) {
    const { search = "", by = "all", location = "", shift = "" } = ctx.query;
    const filter = {};

    /* STEP 1 : Build the search filter (name / employee ID / location / shift) */
    if (search.trim()) {
        const rx = contains(search.trim());

        if (by === "name") filter.name = rx;
        else if (by === "id") filter.employeeId = rx;
        else filter.$or = [{ name: rx }, { employeeId: rx }];
    }

    if (DUTY_LOCATIONS.includes(location)) filter.location = location;
    if (SHIFTS.includes(shift)) filter.shift = shift;

    /* STEP 2 : Ask MongoDB for the records, then STEP 3 : send them back */
    const { total, rows } = await runList(ctx.store.duties, filter, ctx.query);
    return { items: rows.map(toApi), total };
}

/* POST /api/duties */
async function create(ctx) {
    const b = ctx.body;

    /* STEP 1 : Check what the user typed and build the record */
    const doc = {
        name: v.text(b, "name", "Employee name", { max: 100 }),
        employeeId: v.text(b, "employeeId", "Employee ID", { max: 50, required: false }),
        location: v.oneOf(b, "location", "Duty location", DUTY_LOCATIONS),
        shift: v.oneOf(b, "shift", "Duty shift", SHIFTS),
        createdBy: ctx.user._id,
        createdByName: ctx.user.name,
        createdAt: new Date()
    };

    /* STEP 2 : Save to MongoDB, STEP 3 : send the saved record back */
    await ctx.store.duties.insertOne(doc);

    ctx.status = 201;
    return toApi(doc);
}

module.exports = { list, create };
