/* VEHICLE CONTROLLER - list/search, create vehicle movements, and track Out/Return status.
   Data is saved in the MongoDB "vehicles" collection. */

const { VEHICLE_TYPES, MOVEMENTS } = require("../config/constants");
const { HttpError, badRequest } = require("../utils/errors");
const v = require("../utils/validate");
const { contains, runList } = require("../utils/query");

function toApi(d) {
    return {
        id: String(d._id),
        number: d.number,
        driver: d.driver,
        type: d.type,
        movement: d.movement,
        purpose: d.purpose,
        returned: Boolean(d.returned),
        returnedAt: d.returnedAt ? d.returnedAt.toISOString() : null,
        createdBy: d.createdByName || null,
        createdAt: d.createdAt.toISOString()
    };
}

/* GET /api/vehicles */
async function list(ctx) {
    const { search = "", by = "all", movement = "" } = ctx.query;
    const filter = {};

    if (search.trim()) {
        const rx = contains(search.trim());

        if (by === "vehicle") filter.number = rx;
        else if (by === "person") filter.driver = rx;
        else filter.$or = [{ number: rx }, { driver: rx }];
    }

    if (MOVEMENTS.includes(movement)) filter.movement = movement;

    const { total, rows } = await runList(ctx.store.vehicles, filter, ctx.query);
    return { items: rows.map(toApi), total };
}

/* POST /api/vehicles */
async function create(ctx) {
    const b = ctx.body;
    const number = v.text(b, "number", "Vehicle number", { max: 30 }).toUpperCase();
    const movement = v.oneOf(b, "movement", "Movement", MOVEMENTS);

    const doc = {
        number,
        driver: v.text(b, "driver", "Driver name", { max: 100 }),
        type: v.oneOf(b, "type", "Vehicle type", VEHICLE_TYPES),
        movement,
        purpose: v.text(b, "purpose", "Purpose", { max: 300 }),
        returned: false,
        returnedAt: null,
        createdBy: ctx.user._id,
        createdByName: ctx.user.name,
        createdAt: new Date()
    };

    /* If an "Out" vehicle comes back in ("In"), automatically mark its open "Out" record as returned */
    if (movement === "In") {
        await ctx.store.vehicles.updateMany(
            { number, movement: "Out", returned: { $ne: true } },
            { $set: { returned: true, returnedAt: new Date() } }
        );
    }

    await ctx.store.vehicles.insertOne(doc);

    ctx.status = 201;
    return toApi(doc);
}

/* POST /api/vehicles/:id/return - Mark an Out vehicle as Returned */
async function markReturned(ctx) {
    const id = ctx.store.toId(ctx.params.id);
    if (!id) throw badRequest("Invalid vehicle record ID.");

    const existing = await ctx.store.vehicles.findOne({ _id: id });
    if (!existing) throw new HttpError(404, "Vehicle record not found.");
    if (existing.movement !== "Out") throw badRequest("Only 'Out' vehicles can be marked as returned.");

    const now = new Date();
    await ctx.store.vehicles.updateOne(
        { _id: id },
        { $set: { returned: true, returnedAt: now } }
    );

    const updated = await ctx.store.vehicles.findOne({ _id: id });
    return toApi(updated);
}

module.exports = { list, create, markReturned };
