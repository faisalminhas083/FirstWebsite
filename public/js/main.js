/* ==================================================================
   MAIN (loaded last)
   Starts the app: if a login token exists open the app, otherwise show the login screen.
   ================================================================== */

(async function init() {

    if (!Api.getToken()) {
        await checkSetup();
        showAuth();
        return;
    }

    try {
        const me = await Api.get("/auth/me");
        currentUser = me.user;
        showApp();
        await loadAll();

    } catch (err) {
        Api.clearToken();
        await checkSetup();
        showAuth();
        if (err.status === 0) {
            document.getElementById("loginError").textContent = err.message;
        }
    }

})();
