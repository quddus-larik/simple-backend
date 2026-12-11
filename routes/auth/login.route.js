import express from "express";
import pool from "../../lib/connection.js";
import { verifyPassword } from "../../lib/passwords.js";
import { signAccessToken } from "../../lib/tokens.js";

const router = express.Router();

router.post("/login", async (req, res, next) => {
    try {
        const { email, password } = req.body ?? {};

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({ error: "Email is required" });
        }

        if (typeof password !== "string" || !password) {
            return res.status(400).json({ error: "Password is required" });
        }

        const { rows } = await pool.query(
            "SELECT id, email, password_hash, created_at FROM users WHERE email = $1",
            [email.trim().toLowerCase()]
        );

        const user = rows[0];
        const valid = user
            ? await verifyPassword(password, user.password_hash)
            : false;

        if (!valid) {
            return res.status(401).json({ error: "Invalid email or password" });
        }

        res.json({
            token: signAccessToken(user),
            token_type: "Bearer",
            user: {
                id: user.id,
                email: user.email,
                created_at: user.created_at
            }
        });
    } catch (error) {
        next(error);
    }
});

export default router;
