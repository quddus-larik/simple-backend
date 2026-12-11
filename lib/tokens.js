import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";

const DEFAULT_EXPIRES_IN = "1h";

const getSecret = () => {
    const secret = process.env.JWT_SECRET;

    if (!secret) {
        throw new Error("JWT_SECRET is not set");
    }

    return secret;
};

export const signAccessToken = (user) =>
    jwt.sign(
        { email: user.email },
        getSecret(),
        {
            subject: String(user.id),
            jwtid: randomUUID(),
            expiresIn: process.env.JWT_EXPIRES_IN || DEFAULT_EXPIRES_IN
        }
    );

export const verifyAccessToken = (token) => jwt.verify(token, getSecret());
