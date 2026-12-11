import express from "express";
import pool from "../../lib/connection.js";
import { requireAuth } from "../../middleware/auth.js";

const router = express.Router();

router.post("/logout", requireAuth, async (req, res, next) => {
    try {
        const { jti, exp } = req.auth;

        if (jti && exp) {
            await pool.query("DELETE FROM revoked_tokens WHERE expires_at < now()");

            await pool.query(
                `INSERT INTO revoked_tokens (jti, expires_at)
                 VALUES ($1, to_timestamp($2))
                 ON CONFLICT (jti) DO NOTHING`,
                [jti, exp]
            );
        }

        res.status(204).send();
    } catch (error) {
        next(error);
    }
});

export default router;
