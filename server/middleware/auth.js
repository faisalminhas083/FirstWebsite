const { verify } = require("../utils/token");
const { HttpError } = require("../utils/errors");

/* LOGIN CHECK - runs before any route that needs a logged-in user.
   Requires a valid "Authorization: Bearer <token>" header. */
async function requireAuth(ctx) {
    /* STEP 1 : Read the token sent by the browser */
    const header = ctx.req.headers.authorization || "";
    const match = header.match(/^Bearer (.+)$/i);

    const payload = match ? verify(match[1], ctx.cfg.jwtSecret) : null;
    if (!payload) throw new HttpError(401, "Please login to continue.");

    /* STEP 2 : Find the user in MongoDB (so deleted accounts stop working) */
    const id = ctx.store.toId(payload.sub);
    const user = id ? await ctx.store.users.findOne({ _id: id }) : null;

    if (!user) throw new HttpError(401, "Account no longer exists.");

    /* STEP 3 : Remember who is logged in for the controller */
    ctx.user = user;
}

function requireAdmin(ctx) {
    if (!ctx.user || ctx.user.role !== "admin") {
        throw new HttpError(403, "Administrator access required.");
    }
}

module.exports = { requireAuth, requireAdmin };
