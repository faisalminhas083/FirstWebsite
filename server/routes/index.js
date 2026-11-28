const { Router } = require("../utils/router");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rateLimit");

const auth = require("../controllers/auth");
const gatePasses = require("../controllers/gatePasses");
const vehicles = require("../controllers/vehicles");
const duties = require("../controllers/duties");
const dashboard = require("../controllers/dashboard");

function buildRoutes() {
    const r = new Router();

    /* STEP 1 : Health check */
    r.get("/api/health", () => ({ status: "ok" }));

    /* STEP 2 : Login & Forgot Password Notification (public) */
    r.get("/api/auth/setup", auth.setupStatus);
    r.post("/api/auth/signup", rateLimit("signup"), auth.signup);
    r.post("/api/auth/login", rateLimit("login"), auth.login);
    r.post("/api/auth/forgot/request", rateLimit("forgot-r"), auth.requestPasswordReset);

    /* STEP 3 : Current user & Admin Section (admin only) */
    r.get("/api/auth/me", requireAuth, auth.me);
    r.get("/api/users", requireAuth, requireAdmin, auth.listUsers);
    r.post("/api/users", requireAuth, requireAdmin, auth.adminCreateUser);
    r.get("/api/admin/password-requests", requireAuth, requireAdmin, auth.listPasswordRequests);
    r.post("/api/admin/password-requests/:id/reset", requireAuth, requireAdmin, auth.adminResetPassword);

    /* STEP 4 : Dashboard numbers */
    r.get("/api/dashboard", requireAuth, dashboard.summary);

    /* STEP 5 : Gate passes */
    r.get("/api/gate-passes", requireAuth, gatePasses.list);
    r.get("/api/gate-passes/:id", requireAuth, gatePasses.getOne);
    r.post("/api/gate-passes", requireAuth, gatePasses.create);

    /* STEP 6 : Vehicle register */
    r.get("/api/vehicles", requireAuth, vehicles.list);
    r.post("/api/vehicles", requireAuth, vehicles.create);
    r.post("/api/vehicles/:id/return", requireAuth, vehicles.markReturned);

    /* STEP 7 : Employee duty */
    r.get("/api/duties", requireAuth, duties.list);
    r.post("/api/duties", requireAuth, duties.create);

    return r;
}

module.exports = { buildRoutes };
