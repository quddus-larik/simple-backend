import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "crypto";
import { promisify } from "util";

const scrypt = promisify(scryptCallback);

const KEY_LENGTH = 64;

export const hashPassword = async (password) => {
    const salt = randomBytes(16).toString("hex");
    const derived = await scrypt(password, salt, KEY_LENGTH);

    return `scrypt$${salt}$${derived.toString("hex")}`;
};

export const verifyPassword = async (password, stored) => {
    const [scheme, salt, hash] = String(stored).split("$");

    if (scheme !== "scrypt" || !salt || !hash) {
        return false;
    }

    const derived = await scrypt(password, salt, KEY_LENGTH);
    const expected = Buffer.from(hash, "hex");

    if (derived.length !== expected.length) {
        return false;
    }

    return timingSafeEqual(derived, expected);
};
