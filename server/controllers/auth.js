/* AUTH CONTROLLER - login, admin user creation, forgot password notifications.
   Data is saved in the MongoDB "users" and "passwordRequests" collections. */

const { HttpError, badRequest } = require("../utils/errors");
const { sign } = require("../utils/token");
const v = require("../utils/validate");

function publicUser(u) {
    return { id: String(u._id), name: u.name, email: u.email, role: u.role };
}

function issueToken(ctx, user) {
    return sign({ sub: String(user._id), role: user.role }, ctx.cfg.jwtSecret, ctx.cfg.tokenTtlHours);
}

/* Public: tells the login screen whether the first Admin account still has to be created */
async function setupStatus(ctx) {
    return { needsSetup: (await ctx.store.users.countDocuments({})) === 0 };
}

/* Public signup is ONLY allowed for the very first account (initial Admin setup) */
async function signup(ctx) {
    const { store, body } = ctx;

    const isFirstUser = (await store.users.countDocuments({})) === 0;
    if (!isFirstUser) {
        throw new HttpError(403, "Public sign up is disabled. Please ask the Admin to create your account.");
    }

    const name = v.text(body, "name", "Full name", { min: 2, max: 80 });
    const email = v.email(body);
    const password = v.text(body, "password", "Password", { min: 6, max: 128 });

    const user = {
        name,
        email,
        password,
        role: "admin",
        createdAt: new Date()
    };

    try {
        const result = await store.users.insertOne(user);
        user._id = result.insertedId;
    } catch (err) {
        if (err && err.code === 11000) {
            throw new HttpError(409, "An account with this email already exists.");
        }
        throw err;
    }

    ctx.status = 201;
    return { token: issueToken(ctx, user), user: publicUser(user) };
}

/* Admin only: create a new user account */
async function adminCreateUser(ctx) {
    const { store, body } = ctx;

    const name = v.text(body, "name", "Full name", { min: 2, max: 80 });
    const email = v.email(body);
    const password = v.text(body, "password", "Password", { min: 6, max: 128 });
    const role = body.role === "admin" ? "admin" : "user";

    const user = {
        name,
        email,
        password,
        role,
        createdBy: ctx.user._id,
        createdAt: new Date()
    };

    try {
        const result = await store.users.insertOne(user);
        user._id = result.insertedId;
    } catch (err) {
        if (err && err.code === 11000) {
            throw new HttpError(409, "An account with this email already exists.");
        }
        throw err;
    }

    ctx.status = 201;
    return { user: publicUser(user) };
}

async function login(ctx) {
    const email = v.email(ctx.body);
    const password = v.text(ctx.body, "password", "Password", { max: 128 });

    const user = await ctx.store.users.findOne({ email });

    /* Passwords are stored as plain text in MongoDB (on purpose, so the owner can read them) */
    if (!user || typeof user.password !== "string" || user.password !== password) {
        throw new HttpError(401, "Invalid email or password.");
    }

    return { token: issueToken(ctx, user), user: publicUser(user) };
}

function me(ctx) {
    return { user: publicUser(ctx.user) };
}

/* Public: User sends a "Forgot Password" message notification to Admin */
async function requestPasswordReset(ctx) {
    const email = v.email(ctx.body);
    const message = (ctx.body.message || "User requested a password reset.").toString().trim().slice(0, 300);

    const user = await ctx.store.users.findOne({ email });

    /* Save notification if the user exists (always return generic confirmation) */
    if (user) {
        await ctx.store.passwordRequests.insertOne({
            userId: user._id,
            userName: user.name,
            email: user.email,
            message: message || "User requested a password reset.",
            status: "pending",
            createdAt: new Date()
        });
    }

    return { message: "Your request has been sent to the Admin. Please contact the Admin for your new password." };
}

/* Admin only: list password reset notifications */
async function listPasswordRequests(ctx) {
    const requests = await ctx.store.passwordRequests
        .find({})
        .sort({ status: 1, createdAt: -1 })
        .limit(50)
        .toArray();

    return {
        items: requests.map(r => ({
            id: String(r._id),
            userId: String(r.userId),
            userName: r.userName,
            email: r.email,
            message: r.message,
            status: r.status,
            createdAt: r.createdAt.toISOString()
        }))
    };
}

/* Admin only: update the user's password and mark notification resolved */
async function adminResetPassword(ctx) {
    const reqId = ctx.store.toId(ctx.params.id);
    if (!reqId) throw badRequest("Invalid request ID.");

    const newPassword = v.text(ctx.body, "newPassword", "New password", { min: 6, max: 128 });

    const reqDoc = await ctx.store.passwordRequests.findOne({ _id: reqId });
    if (!reqDoc) throw new HttpError(404, "Password reset request not found.");

    await ctx.store.users.updateOne(
        { _id: reqDoc.userId },
        { $set: { password: newPassword } }
    );

    await ctx.store.passwordRequests.updateOne(
        { _id: reqId },
        { $set: { status: "resolved", resolvedAt: new Date(), resolvedBy: ctx.user.name } }
    );

    return { message: "User password updated successfully." };
}

/* Admin only: list registered users */
async function listUsers(ctx) {
    const users = await ctx.store.users.find({}).sort({ createdAt: 1, _id: 1 }).toArray();

    return {
        items: users.map(u => ({
            id: String(u._id),
            name: u.name,
            email: u.email,
            role: u.role,
            createdAt: u.createdAt.toISOString()
        })),
        total: users.length
    };
}

module.exports = {
    setupStatus,
    signup,
    adminCreateUser,
    login,
    me,
    requestPasswordReset,
    listPasswordRequests,
    adminResetPassword,
    listUsers
};
