/* ==================================================================
   GATE PASS
   Create a gate pass (with CNIC, phone, address), list it, print it.
   ================================================================== */

/* STEP 4.1 : when the Gate Pass form is submitted */
document.getElementById("gateForm").addEventListener("submit", async function(e) {

    e.preventDefault();

    try {
        setBusy(this, true);

        /* STEP 4.2 : send the form to the server (saved in MongoDB) */
        const saved = await Api.post("/gate-passes", {
            person: document.getElementById("person").value,
            cnic: document.getElementById("cnic").value,
            phone: document.getElementById("phone").value,
            address: document.getElementById("address").value,
            department: document.getElementById("department").value,
            type: document.getElementById("passType").value,
            approvedBy: document.getElementById("approvedBy").value,
            items: document.getElementById("items").value
        });

        /* STEP 4.3 : add the saved pass to the table */
        gatePasses.push(fromApiPass(saved));

        displayGatePasses();
        displayDashboard();

        this.reset();

        alert("Gate Pass Generated Successfully! Pass No: " + saved.id);

    } catch (err) {
        if (err.status !== 401) alert(err.message);
    } finally {
        setBusy(this, false);
    }

});


function displayGatePasses() {

    const table = document.getElementById("gateRecords");

    table.innerHTML = gatePasses.map(pass => `
        <tr>
            <td>${escapeHTML(pass.id)}</td>
            <td>${escapeHTML(pass.person)}</td>
            <td>${escapeHTML(pass.cnic) || "&mdash;"}</td>
            <td>${escapeHTML(pass.phone) || "&mdash;"}</td>
            <td>${escapeHTML(pass.address) || "&mdash;"}</td>
            <td>${escapeHTML(pass.department)}</td>
            <td>${escapeHTML(pass.type)}</td>
            <td>${escapeHTML(pass.items)}</td>
            <td>
                <button class="action-btn"
                onclick="printPass('${escapeHTML(pass.id)}')">Print</button>
            </td>
        </tr>
    `).join("");

    document.getElementById("passCount").textContent = gatePasses.length;

}


/* ==============================================================
   GATE PASS - PRINT PAGE
   Opens a new window with the printable pass.
   ============================================================== */

function printPass(id) {

    const pass = gatePasses.find(p => p.id === id);

    if (!pass) return;

    const w = window.open("", "_blank");

    if (!w) {
        alert("Please allow pop-ups to print the pass.");
        return;
    }

    w.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Gate Pass ${escapeHTML(pass.id)}</title>

            <style>
                @page { size: A4; margin: 10mm; }

                * { box-sizing: border-box; margin: 0; padding: 0; }

                body {
                    font-family: "Segoe UI", Arial, sans-serif;
                    background: #e9edf1;
                    color: #263746;
                    padding: 25px;
                    -webkit-print-color-adjust: exact;
                    print-color-adjust: exact;
                }

                .toolbar {
                    max-width: 780px;
                    margin: 0 auto 15px;
                    display: flex;
                    justify-content: flex-end;
                    gap: 10px;
                }

                .toolbar button {
                    padding: 10px 22px;
                    border: none;
                    border-radius: 6px;
                    font-size: 14px;
                    cursor: pointer;
                    background: #142536;
                    color: #fff;
                }

                .toolbar button.secondary {
                    background: #fff;
                    color: #142536;
                    border: 1px solid #c8d0d8;
                }

                .sheet {
                    position: relative;
                    max-width: 780px;
                    margin: 0 auto;
                    background: #fff;
                    border: 1px solid #d6dce2;
                    border-top: 8px solid #c69a52;
                    overflow: hidden;
                }

                .watermark {
                    position: absolute;
                    top: 50%;
                    left: 50%;
                    transform: translate(-50%, -50%) rotate(-28deg);
                    font-size: 90px;
                    font-weight: 800;
                    letter-spacing: 10px;
                    color: #142536;
                    opacity: .04;
                    white-space: nowrap;
                    pointer-events: none;
                }

                .head {
                    background: #142536;
                    color: #fff;
                    padding: 24px 30px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }

                .head h1 {
                    font-size: 26px;
                    letter-spacing: 4px;
                    color: #c69a52;
                }

                .head p {
                    font-size: 11px;
                    letter-spacing: 2px;
                    margin-top: 6px;
                    color: #b9c3cb;
                }

                .title-box { text-align: right; }

                .title-box h2 {
                    font-size: 20px;
                    letter-spacing: 3px;
                }

                .title-box span {
                    display: inline-block;
                    margin-top: 8px;
                    padding: 4px 12px;
                    border: 1px solid #c69a52;
                    border-radius: 20px;
                    color: #c69a52;
                    font-size: 12px;
                    letter-spacing: 1px;
                }

                .type-strip {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 14px 30px;
                    background: #f4f6f8;
                    border-bottom: 1px solid #e7ebef;
                    font-size: 13px;
                }

                .type-badge {
                    padding: 6px 16px;
                    border-radius: 4px;
                    color: #fff;
                    font-weight: bold;
                    letter-spacing: 1px;
                    font-size: 12px;
                    text-transform: uppercase;
                }

                .type-outward { background: #bd694e; }
                .type-inward { background: #16845e; }
                .type-returnable { background: #2f6f9f; }

                .body { padding: 28px 30px 10px; position: relative; }

                .grid {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    gap: 0 30px;
                }

                .field {
                    padding: 12px 0;
                    border-bottom: 1px solid #e7ebef;
                }

                .field small {
                    display: block;
                    font-size: 10px;
                    letter-spacing: 1.5px;
                    text-transform: uppercase;
                    color: #8996a1;
                    margin-bottom: 5px;
                }

                .field strong {
                    font-size: 15px;
                    color: #142536;
                }

                .items {
                    margin-top: 22px;
                    border: 1px solid #e7ebef;
                    border-left: 4px solid #c69a52;
                    border-radius: 4px;
                    padding: 16px 18px;
                    min-height: 110px;
                }

                .items small {
                    display: block;
                    font-size: 10px;
                    letter-spacing: 1.5px;
                    text-transform: uppercase;
                    color: #8996a1;
                    margin-bottom: 8px;
                }

                .items p {
                    font-size: 14px;
                    line-height: 1.6;
                    white-space: pre-wrap;
                    word-break: break-word;
                }

                .signs {
                    display: grid;
                    grid-template-columns: repeat(3, 1fr);
                    gap: 30px;
                    padding: 55px 30px 20px;
                    position: relative;
                }

                .sign {
                    border-top: 1.5px solid #142536;
                    padding-top: 8px;
                    text-align: center;
                    font-size: 11px;
                    letter-spacing: 1px;
                    text-transform: uppercase;
                    color: #657480;
                }

                .sign b {
                    display: block;
                    margin-bottom: 3px;
                    color: #142536;
                    font-size: 12px;
                    text-transform: none;
                    letter-spacing: 0;
                }

                .foot {
                    margin-top: 10px;
                    padding: 14px 30px;
                    background: #142536;
                    color: #b9c3cb;
                    font-size: 11px;
                    display: flex;
                    justify-content: space-between;
                    gap: 15px;
                }

                @media print {
                    body { background: #fff; padding: 0; }
                    .toolbar { display: none; }
                    .sheet { border: 1px solid #c8d0d8; border-top: 8px solid #c69a52; }
                }
            </style>
        </head>

        <body>

            <div class="toolbar">
                <button class="secondary" onclick="window.close()">Close</button>
                <button onclick="window.print()">Print Gate Pass</button>
            </div>

            <div class="sheet">

                <div class="watermark">FALETTI'S</div>

                <div class="head">
                    <div>
                        <h1>FALETTI'S HOTEL</h1>
                        <p>LAHORE &bull; SECURITY DEPARTMENT</p>
                    </div>
                    <div class="title-box">
                        <h2>GATE PASS</h2>
                        <span>${escapeHTML(pass.id)}</span>
                    </div>
                </div>

                <div class="type-strip">
                    <span class="type-badge type-${escapeHTML(String(pass.type).toLowerCase())}">${escapeHTML(pass.type)} Pass</span>
                    <span><b>Date &amp; Time:</b> ${escapeHTML(pass.date)}</span>
                </div>

                <div class="body">

                    <div class="grid">
                        <div class="field">
                            <small>Person / Company</small>
                            <strong>${escapeHTML(pass.person)}</strong>
                        </div>

                        <div class="field">
                            <small>CNIC Number</small>
                            <strong>${escapeHTML(pass.cnic) || "&mdash;"}</strong>
                        </div>

                        <div class="field">
                            <small>Phone Number</small>
                            <strong>${escapeHTML(pass.phone) || "&mdash;"}</strong>
                        </div>

                        <div class="field">
                            <small>Purpose / Hall</small>
                            <strong>${escapeHTML(pass.department) || "&mdash;"}</strong>
                        </div>

                        <div class="field">
                            <small>Pass Type</small>
                            <strong>${escapeHTML(pass.type)}</strong>
                        </div>

                        <div class="field">
                            <small>Approved By</small>
                            <strong>${escapeHTML(pass.approved)}</strong>
                        </div>
                    </div>

                    <div class="items">
                        <small>Address</small>
                        <p>${escapeHTML(pass.address) || "&mdash;"}</p>
                    </div>

                    <div class="items">
                        <small>Items Description</small>
                        <p>${escapeHTML(pass.items)}</p>
                    </div>

                </div>

                <div class="signs">
                    <div class="sign"><b>${escapeHTML(pass.approved)}</b>Approved By</div>
                    <div class="sign"><b>&nbsp;</b>Receiver Signature</div>
                    <div class="sign"><b>&nbsp;</b>Security Officer</div>
                </div>

                <div class="foot">
                    <span>This pass is valid only with an authorized signature.</span>
                    <span>Faletti's Hotel Security System &bull; Powered by Faisal Minhas</span>
                </div>

            </div>

        </body>
        </html>
    `);

    w.document.close();

}


/* CNIC box: type 13 digits, dashes are added automatically (12345-1234567-1) */
document.getElementById("cnic").addEventListener("input", function () {
    const d = this.value.replace(/\D/g, "").slice(0, 13);
    this.value = d.length > 12 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}`
               : d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}`
               : d;
});
