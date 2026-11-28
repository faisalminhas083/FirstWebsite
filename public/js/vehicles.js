/* ==================================================================
   VEHICLE REGISTER
   Create vehicle movements, search, print report.
   ================================================================== */

/* ==============================================================
   VEHICLE REGISTER - CREATE + LIST
   ============================================================== */

document.getElementById("vehicleForm").addEventListener("submit", async function(e) {
    e.preventDefault();

    try {
        setBusy(this, true);

        const saved = await Api.post("/vehicles", {
            number: document.getElementById("vehicleNumber").value,
            driver: document.getElementById("driverName").value,
            type: document.getElementById("vehicleType").value,
            movement: document.getElementById("movement").value,
            purpose: document.getElementById("purpose").value
        });

        /* Reload vehicles so any auto-returned 'Out' record updates its status */
        const vRes = await Api.get("/vehicles");
        vehicles = vRes.items.map(fromApiVehicle);

        displayVehicles();
        this.reset();
        alert("Vehicle Movement Saved!");
    } catch (err) {
        if (err.status !== 401) alert(err.message);
    } finally {
        setBusy(this, false);
    }
});

async function markVehicleReturned(id) {
    try {
        const updated = await Api.post("/vehicles/" + encodeURIComponent(id) + "/return", {});
        const idx = vehicles.findIndex(item => item.id === id);
        if (idx !== -1) vehicles[idx] = fromApiVehicle(updated);
        displayVehicles();
    } catch (err) {
        if (err.status !== 401) alert(err.message);
    }
}

function displayVehicles() {
    /* Update Out vs Returned counters */
    const outCount = vehicles.filter(v => v.movement === "Out" && !v.returned).length;
    const returnedCount = vehicles.filter(v => v.movement === "Out" && v.returned).length;

    const outEl = document.getElementById("vehiclesOutCount");
    const retEl = document.getElementById("vehiclesReturnedCount");
    if (outEl) outEl.textContent = outCount;
    if (retEl) retEl.textContent = returnedCount;

    const table = document.getElementById("vehicleRecords");

    table.innerHTML = getFilteredVehicles().map(v => {
        let statusCell = "-";
        if (v.movement === "Out") {
            statusCell = v.returned
                ? `<span style="color:#1b7a43;font-weight:600;">Returned</span>`
                : `<button type="button" class="action-btn" onclick="markVehicleReturned('${escapeHTML(v.id)}')">Mark Returned</button>`;
        } else {
            statusCell = `<span style="color:#5a6a78;">Entry (In)</span>`;
        }

        return `
            <tr>
                <td>${escapeHTML(v.number)}</td>
                <td>${escapeHTML(v.driver)}</td>
                <td>${escapeHTML(v.type)}</td>
                <td>${escapeHTML(v.purpose)}</td>
                <td class="${v.movement === 'In' ? 'status-in' : 'status-out'}">
                    ${escapeHTML(v.movement)}
                </td>
                <td>${escapeHTML(v.date)}</td>
                <td>${statusCell}</td>
            </tr>
        `;
    }).join("");

    if (!table.innerHTML.trim()) {
        table.innerHTML = `<tr><td colspan="7">No vehicle records found.</td></tr>`;
    }

    updateSearchInfo();
    displayDashboard();
}


/* ==============================================================
   VEHICLE SEARCH
   Search by vehicle number or person (driver). Print Results = filtered list, Print All = everything.
   ============================================================== */

function getFilteredVehicles() {

    const term = document.getElementById("vehicleSearch").value.trim().toLowerCase();
    const by = document.getElementById("searchBy").value;

    let list = vehicles.slice().reverse();

    if (!term) return list;

    return list.filter(v => {
        const num = String(v.number || "").toLowerCase();
        const driver = String(v.driver || "").toLowerCase();

        if (by === "vehicle") return num.includes(term);
        if (by === "person") return driver.includes(term);
        return num.includes(term) || driver.includes(term);
    });

}

function updateSearchInfo() {

    const term = document.getElementById("vehicleSearch").value.trim();
    const info = document.getElementById("searchInfo");

    if (!term) {
        info.textContent = "";
        return;
    }

    info.textContent = getFilteredVehicles().length + " record(s) found for \"" + term + "\"";

}

function getSearchLabel() {

    const term = document.getElementById("vehicleSearch").value.trim();
    if (!term) return "";

    const by = document.getElementById("searchBy");
    return by.options[by.selectedIndex].text + ': "' + term + '"';

}

document.getElementById("searchBtn").addEventListener("click", displayVehicles);

document.getElementById("vehicleSearch").addEventListener("input", displayVehicles);

document.getElementById("vehicleSearch").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
        e.preventDefault();
        displayVehicles();
    }
});

document.getElementById("searchBy").addEventListener("change", displayVehicles);

document.getElementById("clearSearchBtn").addEventListener("click", function () {
    document.getElementById("vehicleSearch").value = "";
    document.getElementById("searchBy").value = "all";
    displayVehicles();
});

/* Print Results = what is currently shown (filtered if a search is active) */
document.getElementById("printVehicleReportBtn").addEventListener("click", function () {
    printVehicleReport(getFilteredVehicles(), getSearchLabel());
});

/* Print All = every vehicle record, ignoring the search */
document.getElementById("printAllVehicleBtn").addEventListener("click", function () {
    printVehicleReport(vehicles.slice().reverse(), "");
});


/* ==============================================================
   VEHICLE REPORT - PRINT PAGE
   ============================================================== */

function printVehicleReport(list, label) {

    if (list.length === 0) {

        alert("No vehicle records available to print!");
        return;

    }

    const w = window.open("", "_blank");

    if (!w) {

        alert("Please allow pop-ups to print the report.");
        return;

    }

    const rows = list.map(v => `

        <tr>
            <td>${escapeHTML(v.number)}</td>
            <td>${escapeHTML(v.driver)}</td>
            <td>${escapeHTML(v.type)}</td>
            <td>${escapeHTML(v.purpose)}</td>
            <td>${escapeHTML(v.movement)}</td>
            <td>${escapeHTML(v.date)}</td>
        </tr>

    `).join("");

    w.document.write(`

        <!DOCTYPE html>
        <html>

        <head>

            <title>Vehicle Register Report</title>

            <style>

                body {
                    font-family: Arial;
                    padding: 25px;
                    color: #233;
                }

                h1, h2 {
                    text-align: center;
                }

                h1 {
                    color: #20384d;
                }

                h2 {
                    border-bottom: 2px solid #c69a52;
                    padding-bottom: 12px;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 25px;
                }

                th, td {
                    border: 1px solid #ccc;
                    padding: 10px;
                    text-align: left;
                    font-size: 13px;
                }

                th {
                    background: #20384d;
                    color: white;
                }

                .total {
                    margin-top: 20px;
                    font-weight: bold;
                }

                @media print {

                    body {
                        padding: 10px;
                    }

                    th {
                        background: #20384d !important;
                        color: white !important;
                        print-color-adjust: exact;
                        -webkit-print-color-adjust: exact;
                    }

                }

            </style>

        </head>

        <body>

            <h1>FALETTI'S HOTEL</h1>

            <h2>VEHICLE REGISTER REPORT</h2>

            ${label ? `<p><b>Search Filter:</b> ${escapeHTML(label)}</p>` : ""}

            <p>
                <b>Report Date:</b>
                ${escapeHTML(new Date().toLocaleString())}
            </p>

            <table>

                <thead>

                    <tr>
                        <th>Vehicle Number</th>
                        <th>Driver Name</th>
                        <th>Vehicle Type</th>
                        <th>Purpose</th>
                        <th>Movement</th>
                        <th>Date</th>
                    </tr>

                </thead>

                <tbody>

                    ${rows}

                </tbody>

            </table>

            <p class="total">
                Total Vehicle Records: ${list.length}
            </p>
            <p style="margin-top:30px;text-align:center;font-size:11px;color:#8996a1;">
                Powered by Faisal Minhas
            </p>

            <script>

                window.onload = function() {
                    window.print();
                };

            <\/script>

        </body>

        </html>

    `);

    w.document.close();

}
