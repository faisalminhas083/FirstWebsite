/* ==================================================================
   DASHBOARD
   Welcome banner (name + role icon) and the numbers.
   ================================================================== */

/* ==============================================================
   DASHBOARD NUMBERS
   Vehicles inside, gate passes, employees on duty, movements, recent activity.
   ============================================================== */

function displayDashboard() {

    const inside = vehicles.reduce((count, vehicle) => {

        return count + (vehicle.movement === "In" ? 1 : -1);

    }, 0);

    document.getElementById("insideCount").textContent = Math.max(0, inside);

    document.getElementById("passCount").textContent = gatePasses.length;

    document.getElementById("dutyCount").textContent = duties.length;

    document.getElementById("movementCount").textContent = vehicles.length;

    const recent = vehicles.slice(-5).reverse();

    document.getElementById("recentVehicles").innerHTML = recent.map(v => `

        <tr>
            <td>${escapeHTML(v.number)}</td>
            <td>${escapeHTML(v.driver)}</td>
            <td>${escapeHTML(v.movement)}</td>
            <td>${escapeHTML(v.date)}</td>
        </tr>

    `).join("");

}
