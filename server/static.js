const fs = require("node:fs");
const path = require("node:path");

const TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".woff2": "font/woff2"
};

/* Serves the frontend folder. Returns true if it handled the request. */
function serveStatic(req, res, pathname, rootDir) {
    if (req.method !== "GET" && req.method !== "HEAD") return false;

    let relative;
    try {
        relative = decodeURIComponent(pathname);
    } catch {
        res.writeHead(400).end("Bad request");
        return true;
    }

    if (relative.endsWith("/")) relative += "index.html";

    const file = path.normalize(path.join(rootDir, relative));

    /* block path traversal such as /../../etc/passwd */
    if (file !== rootDir && !file.startsWith(rootDir + path.sep)) {
        res.writeHead(403).end("Forbidden");
        return true;
    }

    fs.stat(file, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
            return;
        }

        res.writeHead(200, {
            "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
            "Content-Length": stat.size,
            "Cache-Control": "no-cache"
        });

        if (req.method === "HEAD") return res.end();
        fs.createReadStream(file).pipe(res);
    });

    return true;
}

module.exports = { serveStatic };
