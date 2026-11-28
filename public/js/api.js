/* ==================================================================
   API HELPER  -  how the browser talks to the backend
   ------------------------------------------------------------------
   STEP 1 : js/config.js sets the backend address (API_BASE)
   STEP 2 : Api.get(path) / Api.post(path, data) send the request
   STEP 3 : the login token (saved after login) is added automatically
   STEP 4 : errors come back as ApiError with a readable message
   ================================================================== */

const TOKEN_KEY = "faletti_token";

class ApiError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

const Api = {
    base: (window.APP_CONFIG && window.APP_CONFIG.API_BASE) || "/api",
    onUnauthorized: null,

    getToken() {
        try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
    },

    setToken(token) {
        try { localStorage.setItem(TOKEN_KEY, token); } catch (e) { /* ignore */ }
    },

    clearToken() {
        try { localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
    },

    async request(method, path, body, { auth = true } = {}) {
        const headers = { "Content-Type": "application/json" };
        const token = this.getToken();
        if (auth && token) headers.Authorization = "Bearer " + token;

        let res;
        try {
            res = await fetch(this.base + path, {
                method,
                headers,
                body: body !== undefined ? JSON.stringify(body) : undefined
            });
        } catch (e) {
            throw new ApiError(0, "Cannot reach the server. Please make sure the backend is running.");
        }

        let data = {};
        try { data = await res.json(); } catch (e) { /* empty body */ }

        if (!res.ok) {
            if (res.status === 401 && auth && this.onUnauthorized) this.onUnauthorized();
            throw new ApiError(res.status, data.error || "Request failed (" + res.status + ").");
        }

        return data;
    },

    get(path, options) { return this.request("GET", path, undefined, options); },
    post(path, body, options) { return this.request("POST", path, body, options); }
};
