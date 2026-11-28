const { HttpError } = require("./errors");

const MAX_BODY_BYTES = 100 * 1024;

function sendJson(res, status, data) {
    const body = JSON.stringify(data);
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body)
    });
    res.end(body);
}

function readJson(req) {
    return new Promise((resolve, reject) => {
        const chunks = [];
        let size = 0;

        req.on("data", chunk => {
            size += chunk.length;
            if (size > MAX_BODY_BYTES) {
                reject(new HttpError(413, "Request body too large."));
                req.destroy();
                return;
            }
            chunks.push(chunk);
        });

        req.on("end", () => {
            if (size === 0) return resolve({});
            try {
                const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
                if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
                    return reject(new HttpError(400, "Request body must be a JSON object."));
                }
                resolve(parsed);
            } catch {
                reject(new HttpError(400, "Request body is not valid JSON."));
            }
        });

        req.on("error", reject);
    });
}

module.exports = { sendJson, readJson };
