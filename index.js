import "dotenv/config";
import express from "express";
import swaggerUi from "swagger-ui-express";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import pool from "./lib/connection.js";
import signUpRouter from "./routes/auth/sign-up.route.js";
import loginRouter from "./routes/auth/login.route.js";
import logoutRouter from "./routes/auth/logout.route.js";
import publicRouter from "./routes/public.route.js";
import protectedRouter from "./routes/protected.route.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const swaggerDocument = JSON.parse(readFileSync(join(__dirname, "openapi.json"), "utf8"));

await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        done BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
`);

await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
`);

await pool.query(`
    CREATE TABLE IF NOT EXISTS revoked_tokens (
        jti TEXT PRIMARY KEY,
        expires_at TIMESTAMPTZ NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
`);

const { rows: countRows } = await pool.query("SELECT COUNT(*)::int AS count FROM tasks");

if (countRows[0].count === 0) {
    await pool.query(`
        INSERT INTO tasks (title, done)
        VALUES
            ('Buy groceries', FALSE),
            ('Finish project report', TRUE),
            ('Call the dentist', FALSE);
    `);
}

const toTask = (row) => ({
    id: row.id,
    title: row.title,
    done: row.done
});

const app = express();
app.use(express.json());
app.use("/auth", signUpRouter, loginRouter, logoutRouter);
app.use("/public", publicRouter);
app.use("/protected", protectedRouter);
const port = Number(process.env.PORT) || 3000;

app.get("/", (req, res) => {
    res.json({
        name: "Task API",
        version: "1.1.0",
        endpoints: [
            "/tasks",
            "/stats",
            "/auth/signup",
            "/auth/login",
            "/auth/logout",
            "/public/info",
            "/protected/profile",
            "/protected/dashboard"
        ]
    });
});

app.get("/health", async (req, res) => {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
});

app.get("/tasks", async (req, res) => {
    const { search, done, sort } = req.query;

    const conditions = [];
    const params = [];

    if (search !== undefined) {
        params.push(`%${String(search)}%`);
        conditions.push(`title ILIKE $${params.length}`);
    }

    if (done !== undefined) {
        params.push(String(done).toLowerCase() === "true");
        conditions.push(`done = $${params.length}`);
    }

    const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = sort === "title" ? "LOWER(title) ASC, id ASC" : "id ASC";

    const { rows } = await pool.query(
        `SELECT id, title, done FROM tasks${where} ORDER BY ${orderBy}`,
        params
    );

    res.json({
        tasks: rows.map(toTask)
    });
});

app.get("/stats", async (req, res) => {
    const { rows } = await pool.query(`
        SELECT
            COUNT(*)::int AS total,
            COUNT(*) FILTER (WHERE done)::int AS completed,
            COUNT(*) FILTER (WHERE NOT done)::int AS pending
        FROM tasks
    `);

    res.json(rows[0]);
});

app.post("/tasks", async (req, res) => {
    const { title } = req.body ?? {};

    if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ error: "Title is required" });
    }

    const { rows } = await pool.query(
        `INSERT INTO tasks (title, done, created_at, updated_at)
         VALUES ($1, FALSE, now(), now())
         RETURNING id, title, done`,
        [title.trim()]
    );

    res.status(201).json({
        task: toTask(rows[0])
    });
});

app.get("/tasks/:id", async (req, res) => {
    const taskId = Number(req.params.id);

    if (!Number.isInteger(taskId) || taskId < 1) {
        return res.status(404).json({ error: "Task not found" });
    }

    const { rows } = await pool.query(
        "SELECT id, title, done FROM tasks WHERE id = $1",
        [taskId]
    );

    if (rows.length === 0) {
        return res.status(404).json({ error: "Task not found" });
    }

    res.json({
        task: toTask(rows[0])
    });
});

app.put("/tasks/:id", async (req, res) => {
    const taskId = Number(req.params.id);

    if (!Number.isInteger(taskId) || taskId < 1) {
        return res.status(404).json({ error: "Task not found" });
    }

    const existing = await pool.query("SELECT id FROM tasks WHERE id = $1", [taskId]);

    if (existing.rowCount === 0) {
        return res.status(404).json({ error: "Task not found" });
    }

    const { title, done } = req.body ?? {};

    if (title === undefined && done === undefined) {
        return res.status(400).json({ error: "Body must include title or done" });
    }

    const updates = [];
    const values = [];

    if (title !== undefined) {
        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({ error: "Title cannot be empty" });
        }
        values.push(title.trim());
        updates.push(`title = $${values.length}`);
    }

    if (done !== undefined) {
        values.push(Boolean(done));
        updates.push(`done = $${values.length}`);
    }

    values.push(new Date().toISOString());
    updates.push(`updated_at = $${values.length}`);

    values.push(taskId);

    const { rows } = await pool.query(
        `UPDATE tasks SET ${updates.join(", ")} WHERE id = $${values.length} RETURNING id, title, done`,
        values
    );

    res.json({
        task: toTask(rows[0])
    });
});

app.delete("/tasks/:id", async (req, res) => {
    const taskId = Number(req.params.id);

    if (!Number.isInteger(taskId) || taskId < 1) {
        return res.status(404).json({ error: "Task not found" });
    }

    const result = await pool.query("DELETE FROM tasks WHERE id = $1", [taskId]);

    if (result.rowCount === 0) {
        return res.status(404).json({ error: "Task not found" });
    }

    res.status(204).send();
});

app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use((err, req, res, next) => {
    console.error(err);
    res.status(500).json({ error: "Internal server error" });
});

const server = app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});

const shutdown = () => {
    server.close(async () => {
        await pool.end();
        process.exit(0);
    });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
