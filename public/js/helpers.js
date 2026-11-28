/* ==================================================================
   HELPERS (loaded first)
   Small tools used by every other file: safe text, dates, button lock.
   ================================================================== */

/* Stops typed text from being run as code (always use escapeHTML when showing user text) */
function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => ({

        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"

    })[char]);

}

/* Server date (ISO text) -> readable date and time */
function formatDate(iso) {
    const d = new Date(iso);
    return isNaN(d) ? "" : d.toLocaleString();
}

/* Disable / enable all buttons of a form while it is being sent */
function setBusy(form, busy) {
    form.querySelectorAll("button").forEach(btn => { btn.disabled = busy; });
}

/* Role icon + label: shield for Admin, person for User (used in the top bar and the dashboard) */
const ROLE_ICONS = {
    admin: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>',
    user: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
};

function roleHTML(role) {
    return role === "admin"
        ? ROLE_ICONS.admin + "<span>Administrator</span>"
        : ROLE_ICONS.user + "<span>User</span>";
}
