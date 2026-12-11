import express from "express";
import pool from "../lib/connection.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

router.use(requireAuth);

router.get("/profile", (req, res) => {
    res.json({ user: req.user });
});

router.get("/dashboard", async (req, res, next) => {
    try {
        const { rows } = await pool.query(`
            SELECT
                COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE done)::int AS completed,
                COUNT(*) FILTER (WHERE NOT done)::int AS pending
            FROM tasks
        `);

        res.json({
            message: `Welcome back, ${req.user.email}`,
            user: req.user,
            tasks: rows[0]
        });
    } catch (error) {
        next(error);
    }
});

export default router;
