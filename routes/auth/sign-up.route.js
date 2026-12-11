import express from "express";
import pool from "../../lib/connection.js";
import { hashPassword } from "../../lib/passwords.js";

const router = express.Router();

router.post("/signup", async (req, res, next) => {
    try {
        const { email, password } = req.body ?? {};

        if (typeof email !== "string" || !email.trim()) {
            return res.status(400).json({ error: "Email is required" });
        }

        if (typeof password !== "string" || !password.trim()) {
            return res.status(400).json({ error: "Password is required" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const passwordHash = await hashPassword(password);

        const { rows } = await pool.query(
            `INSERT INTO users (email, password_hash, created_at, updated_at)
             VALUES ($1, $2, now(), now())
             ON CONFLICT (email) DO NOTHING
             RETURNING id, email, created_at`,
            [normalizedEmail, passwordHash]
        );

        if (rows.length === 0) {
            return res.status(409).json({ error: "Email is already registered" });
        }

        res.status(201).json({ user: rows[0] });
    } catch (error) {
        next(error);
    }
});

export default router;
