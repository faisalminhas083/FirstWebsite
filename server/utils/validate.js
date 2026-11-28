const { badRequest } = require("./errors");

/* Read a trimmed text field from the request body */
function text(body, key, label, { min = 1, max = 200, required = true } = {}) {
    const value = body[key];

    if (value === undefined || value === null || value === "") {
        if (required) throw badRequest(`${label} is required.`);
        return "";
    }

    if (typeof value !== "string") throw badRequest(`${label} must be text.`);

    const trimmed = value.trim();

    if (required && trimmed.length < min) {
        throw badRequest(min <= 1 ? `${label} is required.` : `${label} must be at least ${min} characters.`);
    }

    if (trimmed.length > max) throw badRequest(`${label} must be at most ${max} characters.`);

    return trimmed;
}

function oneOf(body, key, label, allowed) {
    const value = body[key];
    if (!allowed.includes(value)) {
        throw badRequest(`${label} must be one of: ${allowed.join(", ")}.`);
    }
    return value;
}

function email(body, key = "email") {
    const value = text(body, key, "Email", { max: 150 }).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) throw badRequest("Email is not valid.");
    return value;
}

/* Pakistani CNIC: 13 digits, saved as 12345-1234567-1 (typed with or without dashes) */
function cnic(body, key = "cnic") {
    const value = text(body, key, "CNIC number", { max: 20 });
    const digits = value.replace(/[\s-]/g, "");
    if (!/^\d{13}$/.test(digits)) throw badRequest("CNIC number must be 13 digits, like 12345-1234567-1.");
    return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

/* Phone: 7 to 15 digits, may start with + and contain spaces or dashes */
function phone(body, key = "phone") {
    const value = text(body, key, "Phone number", { max: 25 });
    if (!/^\+?[\d\s-]+$/.test(value) || value.replace(/\D/g, "").length < 7 || value.replace(/\D/g, "").length > 15) {
        throw badRequest("Phone number is not valid (7 to 15 digits).");
    }
    return value;
}

module.exports = { text, oneOf, email, cnic, phone };
