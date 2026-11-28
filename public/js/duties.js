/* ==================================================================
   EMPLOYEE DUTY
   Create duty records, search, print report.
   ================================================================== */

/* ==============================================================
   EMPLOYEE DUTY - CREATE + LIST
   ============================================================== */

document.getElementById("dutyForm").addEventListener("submit", async function(e) {

    e.preventDefault();

    try {
        setBusy(this, true);

        /* STEP 9.1 : send the form to the server (saved in MongoDB) */
        const saved = await Api.post("/duties", {
            name: document.getElementById("employeeName").value,
            employeeId: document.getElementById("employeeId").value,
            location: document.getElementById("dutyLocation").value,
            shift: document.getElementById("shift").value
        });

        /* STEP 9.2 : add the saved record to the table */
        duties.push(fromApiDuty(saved));

        displayDuties();
        displayDashboard();

        this.reset();

        alert("Employee Duty Assigned!");

    } catch (err) {
        if (err.status !== 401) alert(err.message);
    } finally {
        setBusy(this, false);
    }

});


function displayDuties() {

    const table = document.getElementById("dutyRecords");

    table.innerHTML = getFilteredDuties().map(duty => `
        <tr>
            <td>${escapeHTML(duty.name)}</td>
            <td>${escapeHTML(duty.id)}</td>
            <td>${escapeHTML(duty.location)}</td>
            <td>${escapeHTML(duty.shift)}</td>
        </tr>
    `).join("");

    if (!table.innerHTML.trim()) {
        table.innerHTML = `<tr><td colspan="4">No employee duty records found.</td></tr>`;
    }

    updateDutySearchInfo();

    document.getElementById("dutyCount").textContent = duties.length;

}


/* ==============================================================
   EMPLOYEE DUTY SEARCH
   Search by employee name or employee ID. Print Results = filtered list, Print All = everything.
   ============================================================== */

function getFilteredDuties() {

    const term = document.getElementById("dutySearch").value.trim().toLowerCase();
    const by = document.getElementById("dutySearchBy").value;

    if (!term) return duties.slice();

    return duties.filter(d => {
        const name = String(d.name || "").toLowerCase();
        const id = String(d.id || "").toLowerCase();

        if (by === "name") return name.includes(term);
        if (by === "id") return id.includes(term);
        return name.includes(term) || id.includes(term);
    });

}

function updateDutySearchInfo() {

    const term = document.getElementById("dutySearch").value.trim();
    const info = document.getElementById("dutySearchInfo");

    info.textContent = term
        ? getFilteredDuties().length + " record(s) found for \"" + term + "\""
        : "";

}

function getDutySearchLabel() {

    const term = document.getElementById("dutySearch").value.trim();
    if (!term) return "";

    const by = document.getElementById("dutySearchBy");
    return by.options[by.selectedIndex].text + ': "' + term + '"';

}

document.getElementById("dutySearchBtn").addEventListener("click", displayDuties);

document.getElementById("dutySearch").addEventListener("input", displayDuties);

document.getElementById("dutySearch").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
        e.preventDefault();
        displayDuties();
    }
});

document.getElementById("dutySearchBy").addEventListener("change", displayDuties);

document.getElementById("dutyClearBtn").addEventListener("click", function () {
    document.getElementById("dutySearch").value = "";
    document.getElementById("dutySearchBy").value = "all";
    displayDuties();
});

/* Print Results = what is currently shown (filtered if a search is active) */
document.getElementById("printDutyBtn").addEventListener("click", function () {
    printDutyReport(getFilteredDuties(), getDutySearchLabel());
});

/* Print All = every duty record, ignoring the search */
document.getElementById("printAllDutyBtn").addEventListener("click", function () {
    printDutyReport(duties.slice(), "");
});


/* ==============================================================
   EMPLOYEE DUTY REPORT - PRINT PAGE
   ============================================================== */

function printDutyReport(list, label) {

    if (list.length === 0) {
        alert("No employee duty records available to print!");
        return;
    }

    const w = window.open("", "_blank");

    if (!w) {
        alert("Please allow pop-ups to print the report.");
        return;
    }

    const rows = list.map(d => `
        <tr>
            <td>${escapeHTML(d.name)}</td>
            <td>${escapeHTML(d.id)}</td>
            <td>${escapeHTML(d.location)}</td>
            <td>${escapeHTML(d.shift)}</td>
        </tr>
    `).join("");

    w.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Employee Duty Report</title>
            <style>
                body { font-family: Arial; padding: 25px; color: #233; }
                h1, h2 { text-align: center; }
                h1 { color: #20384d; }
                h2 { border-bottom: 2px solid #c69a52; padding-bottom: 12px; }
                table { width: 100%; border-collapse: collapse; margin-top: 25px; }
                th, td { border: 1px solid #ccc; padding: 10px; text-align: left; font-size: 13px; }
                th { background: #20384d; color: white; }
                .total { margin-top: 20px; font-weight: bold; }
                .credit { margin-top: 30px; text-align: center; font-size: 11px; color: #8996a1; }
                @media print {
                    body { padding: 10px; }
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
            <h2>EMPLOYEE DUTY REPORT</h2>

            <p><b>Report Date:</b> ${escapeHTML(new Date().toLocaleString())}</p>
            ${label ? `<p><b>Search Filter:</b> ${escapeHTML(label)}</p>` : ""}

            <table>
                <thead>
                    <tr>
                        <th>Employee Name</th>
                        <th>Employee ID</th>
                        <th>Duty Location</th>
                        <th>Shift</th>
                    </tr>
                </thead>
                <tbody>${rows}</tbody>
            </table>

            <p class="total">Total Employee Records: ${list.length}</p>
            <p class="credit">Powered by Faisal Minhas</p>

            <script>
                window.onload = function() { window.print(); };
            <\/script>
        </body>
        </html>
    `);

    w.document.close();

}
