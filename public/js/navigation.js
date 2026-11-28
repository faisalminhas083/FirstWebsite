/* ==================================================================
   NAVIGATION + LOADING DATA
   Sidebar page switching, and loading all records from the server after login.
   ================================================================== */

function showPage(pageId, button) {

    /* Only Admins may open the Admin Section */
    if (pageId === "admin" && !(currentUser && currentUser.role === "admin")) return;

    document.querySelectorAll(".page").forEach(page => {
        page.classList.remove("active");
    });

    document.getElementById(pageId).classList.add("active");

    document.querySelectorAll("nav button").forEach(btn => {
        btn.classList.remove("active");
    });

    button.classList.add("active");
}

/* Load all records from the server (MongoDB) after login */
async function loadAll() {
    try {
        const [g, v, d] = await Promise.all([
            Api.get("/gate-passes"),
            Api.get("/vehicles"),
            Api.get("/duties")
        ]);

        gatePasses = g.items.map(fromApiPass);
        vehicles = v.items.map(fromApiVehicle);
        duties = d.items.map(fromApiDuty);

        if (currentUser && currentUser.role === "admin") {
            await loadAdminData();
        }
    } catch (err) {
        if (err.status !== 401) alert(err.message);
    }

    displayGatePasses();
    displayVehicles();
    displayDuties();
    displayDashboard();
}
