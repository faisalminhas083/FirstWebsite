class Router {
    constructor() {
        this.routes = [];
    }

    add(method, pattern, ...handlers) {
        const keys = [];
        const source = pattern.replace(/:([A-Za-z]+)/g, (_, key) => {
            keys.push(key);
            return "([^/]+)";
        });
        this.routes.push({ method, keys, handlers, regex: new RegExp(`^${source}/?$`) });
    }

    get(pattern, ...h) { this.add("GET", pattern, ...h); }
    post(pattern, ...h) { this.add("POST", pattern, ...h); }

    /* Returns { route, params } | { methodNotAllowed: true } | null */
    match(method, pathname) {
        let pathMatched = false;

        for (const route of this.routes) {
            const m = route.regex.exec(pathname);
            if (!m) continue;

            pathMatched = true;
            if (route.method !== method) continue;

            const params = {};
            route.keys.forEach((key, i) => {
                params[key] = decodeURIComponent(m[i + 1]);
            });
            return { route, params };
        }

        return pathMatched ? { methodNotAllowed: true } : null;
    }
}

module.exports = { Router };
