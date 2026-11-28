/* ==================================================================
   LOGIN / FORGOT PASSWORD / FIRST-TIME SETUP
   Login, forgot-password request, first Admin sign up, start and end of a session.
   ================================================================== */

/* Ask the server if the first Admin account still has to be created (only then Sign Up is shown) */
async function checkSetup() {
    try {
        const res = await Api.get("/auth/setup", { auth: false });
        needsSetup = Boolean(res.needsSetup);
    } catch (e) {
        needsSetup = false;
    }
    document.getElementById("signupHint").style.display = needsSetup ? "block" : "none";
    return needsSetup;
}

function switchAuth(mode) {
    if (mode === "signup" && !needsSetup) mode = "login";
    document.getElementById("loginForm").style.display = mode === "login" ? "block" : "none";
    document.getElementById("signupForm").style.display = mode === "signup" ? "block" : "none";
    document.getElementById("forgotForm").style.display = mode === "forgot" ? "block" : "none";
    document.getElementById("loginError").textContent = "";
    document.getElementById("signupError").textContent = "";
    document.getElementById("forgotError").textContent = "";
    document.getElementById("forgotSuccess").textContent = "";
}

/* FORGOT PASSWORD -> Sends notification to Admin */
document.getElementById("forgotForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const error = document.getElementById("forgotError");
    const success = document.getElementById("forgotSuccess");
    error.textContent = "";
    success.textContent = "";

    const email = document.getElementById("forgotEmail").value.trim().toLowerCase();
    const message = document.getElementById("forgotMessage").value.trim();

    if (!email) {
        error.textContent = "Please enter your registered email.";
        return;
    }

    try {
        setBusy(this, true);
        const res = await Api.post("/auth/forgot/request", { email, message }, { auth: false });
        this.reset();
        success.textContent = res.message;
    } catch (err) {
        error.textContent = err.message;
    } finally {
        setBusy(this, false);
    }
});

function showApp() {
    document.getElementById("authScreen").style.display = "none";
    document.getElementById("app").style.display = "block";

    const name = currentUser ? currentUser.name : "Security Admin";
    const email = currentUser ? currentUser.email : "Security Department";
    const isAdmin = currentUser && currentUser.role === "admin";

    /* Admin Section button (and page) exist only for Admins; normal users never see them */
    const adminBtn = document.getElementById("navAdminBtn");
    adminBtn.style.display = isAdmin ? "block" : "none";

    /* Always start on the Dashboard (so a user never lands on a page left open by a previous Admin) */
    showPage("dashboard", document.querySelector("nav button"));

    const initials = name.trim().split(/\s+/).slice(0, 2)
        .map(part => part.charAt(0).toUpperCase()).join("") || "SA";

    const hour = new Date().getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    document.getElementById("userName").textContent = name;
    document.getElementById("userEmail").textContent = email;

    /* Role (icon + text) in the top bar and in the dashboard banner */
    const role = isAdmin ? "admin" : "user";
    const rolePill = document.getElementById("userRole");
    rolePill.innerHTML = roleHTML(role);
    rolePill.className = "role-pill role-" + role;

    const badge = document.getElementById("welcomeBadge");
    badge.innerHTML = roleHTML(role);
    badge.className = "welcome-badge role-" + role;
    document.getElementById("userAvatar").textContent = initials;
    document.getElementById("greeting").textContent = greeting;
    document.getElementById("welcomeName").textContent = name;
    document.getElementById("welcomeDate").textContent = new Date().toLocaleDateString(undefined, {
        weekday: "long", year: "numeric", month: "long", day: "numeric"
    });
}

document.getElementById("signupForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const error = document.getElementById("signupError");
    error.textContent = "";

    const password = document.getElementById("signupPassword").value;
    const confirm = document.getElementById("signupConfirm").value;

    if (password.length < 6) {
        error.textContent = "Password must be at least 6 characters.";
        return;
    }

    if (password !== confirm) {
        error.textContent = "Passwords do not match.";
        return;
    }

    try {
        setBusy(this, true);

        const data = await Api.post("/auth/signup", {
            name: document.getElementById("signupName").value,
            email: document.getElementById("signupEmail").value,
            password
        }, { auth: false });

        this.reset();
        await startSession(data);

    } catch (err) {
        error.textContent = err.message;
    } finally {
        setBusy(this, false);
    }
});

function showAuth() {
    document.getElementById("app").style.display = "none";
    document.getElementById("authScreen").style.display = "flex";
}

/* Save the login, open the app and load all records from the server */
async function startSession(data) {
    Api.setToken(data.token);
    currentUser = data.user;
    showApp();
    await loadAll();
}

function endSession() {
    Api.clearToken();
    currentUser = null;
    gatePasses = [];
    vehicles = [];
    duties = [];
    adminUsers = [];
    passwordRequests = [];
    needsSetup = false;
    document.getElementById("signupHint").style.display = "none";
    checkSetup();
    switchAuth("login");
    showAuth();
}

Api.onUnauthorized = function () {
    endSession();
    document.getElementById("loginError").textContent = "Your session has expired. Please login again.";
};

document.getElementById("loginForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const error = document.getElementById("loginError");
    error.textContent = "";

    try {
        setBusy(this, true);

        const data = await Api.post("/auth/login", {
            email: document.getElementById("loginEmail").value,
            password: document.getElementById("loginPassword").value
        }, { auth: false });

        this.reset();
        await startSession(data);

    } catch (err) {
        error.textContent = err.message;
    } finally {
        setBusy(this, false);
    }
});

document.getElementById("logoutBtn").addEventListener("click", endSession);
