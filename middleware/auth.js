import jwt from "jsonwebtoken";
import pool from "../lib/connection.js";
import { verifyAccessToken } from "../lib/tokens.js";

export const requireAuth = async (req, res, next) => {
    const [scheme, token] = (req.get("authorization") ?? "").split(" ");

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({ error: "Missing bearer token" });
    }

    let payload;

    try {
        payload = verifyAccessToken(token);
    } catch (error) {
        if (error instanceof jwt.TokenExpiredError) {
            return res.status(401).json({ error: "Token has expired" });
        }

        return res.status(401).json({ error: "Invalid token" });
    }

    try {
        const revoked = await pool.query(
            "SELECT 1 FROM revoked_tokens WHERE jti = $1",
            [payload.jti]
        );

        if (revoked.rowCount > 0) {
            return res.status(401).json({ error: "Token has been revoked" });
        }

        const { rows } = await pool.query(
            "SELECT id, email, created_at FROM users WHERE id = $1",
            [payload.sub]
        );

        if (rows.length === 0) {
            return res.status(401).json({ error: "User no longer exists" });
        }

        req.user = rows[0];
        req.auth = { jti: payload.jti, exp: payload.exp };
        next();
    } catch (error) {
        next(error);
    }
};
