/* ==================================================================
   ADMIN SECTION
   Create users and answer password requests. Admin only (the server also checks this).
   ================================================================== */

/* ==============================================================
   ADMIN SECTION : CREATE USERS & PASSWORD RESET REQUESTS
   Only an Admin can open this page (the server also checks this).
   ============================================================== */

async function loadAdminData() {
    const [u, r] = await Promise.all([
        Api.get("/users"),
        Api.get("/admin/password-requests")
    ]);
    adminUsers = u.items;
    passwordRequests = r.items;
    displayAdminData();
}

function displayAdminData() {

    document.getElementById("adminUserRecords").innerHTML = adminUsers.map(u => `
        <tr>
            <td>${escapeHTML(u.name)}</td>
            <td>${escapeHTML(u.email)}</td>
            <td><span class="badge ${u.role === "admin" ? "admin-badge" : ""}">${u.role === "admin" ? "Admin" : "User"}</span></td>
            <td>${escapeHTML(formatDate(u.createdAt))}</td>
        </tr>
    `).join("");

    document.getElementById("passwordRequestRecords").innerHTML = passwordRequests.length
        ? passwordRequests.map(r => `
        <tr>
            <td>${escapeHTML(r.userName)}</td>
            <td>${escapeHTML(r.email)}</td>
            <td>${escapeHTML(r.message)}</td>
            <td><span class="badge ${r.status === "pending" ? "pending" : ""}">${escapeHTML(r.status)}</span></td>
            <td>${r.status === "pending" ? `
                <div class="reset-row">
                    <input type="text" id="newPw_${escapeHTML(r.id)}" placeholder="New password" minlength="6" autocomplete="off">
                    <button type="button" class="action-btn" onclick="adminUpdateUserPassword('${escapeHTML(r.id)}')">Set</button>
                </div>` : "Done"}
            </td>
        </tr>`).join("")
        : `<tr><td colspan="5">No password requests.</td></tr>`;
}

/* Admin creates a new user account */
document.getElementById("adminUserForm").addEventListener("submit", async function (e) {
    e.preventDefault();

    const error = document.getElementById("adminUserError");
    error.textContent = "";

    try {
        setBusy(this, true);

        await Api.post("/users", {
            name: document.getElementById("adminUserName").value,
            email: document.getElementById("adminUserEmail").value,
            password: document.getElementById("adminUserPassword").value,
            role: document.getElementById("adminUserRole").value
        });

        this.reset();
        await loadAdminData();
        alert("User account created successfully.");

    } catch (err) {
        if (err.status !== 401) error.textContent = err.message;
    } finally {
        setBusy(this, false);
    }
});

/* Admin sets a new password for a user who asked for it */
async function adminUpdateUserPassword(requestId) {
    const input = document.getElementById("newPw_" + requestId);
    const newPassword = input ? input.value.trim() : "";

    if (newPassword.length < 6) {
        alert("New password must be at least 6 characters.");
        return;
    }

    try {
        const res = await Api.post("/admin/password-requests/" + encodeURIComponent(requestId) + "/reset", { newPassword });
        await loadAdminData();
        alert(res.message);
    } catch (err) {
        if (err.status !== 401) alert(err.message);
    }
}
