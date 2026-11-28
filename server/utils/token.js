const crypto = require("node:crypto");

const b64 = obj => Buffer.from(JSON.stringify(obj)).toString("base64url");

function sign(payload, secret, ttlHours) {
    const header = b64({ alg: "HS256", typ: "JWT" });
    const body = b64({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlHours * 3600 });
    const sig = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
    return `${header}.${body}.${sig}`;
}

function verify(token, secret) {
    const parts = String(token).split(".");
    if (parts.length !== 3) return null;

    const [header, body, sig] = parts;
    const expected = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest();
    const given = Buffer.from(sig, "base64url");

    if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;

    try {
        const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
        if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
        return payload;
    } catch {
        return null;
    }
}

module.exports = { sign, verify };
