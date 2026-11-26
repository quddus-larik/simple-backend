import express from "express";
import swaggerUi from "swagger-ui-express";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import Database from "better-sqlite3";

const __dirname = dirname(fileURLToPath(import.meta.url));
const swaggerDocument = JSON.parse(readFileSync(join(__dirname, "openapi.json"), "utf8"));
const db = new Database(join(__dirname, "tasks.db"));

db.exec(`
    CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        done INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
`);

const taskCount = db.prepare("SELECT COUNT(*) AS count FROM tasks").get().count;

if (taskCount === 0) {
    const insertSeed = db.prepare("INSERT INTO tasks (title, done) VALUES (?, ?)");
    db.transaction(() => {
        insertSeed.run("Buy groceries", 0);
        insertSeed.run("Finish project report", 1);
        insertSeed.run("Call the dentist", 0);
    })();
}

const toTask = (row) => ({
    id: row.id,
    title: row.title,
    done: Boolean(row.done)
});

const app = express();
app.use(express.json());
const port = 3000;

app.get("/", (req, res) => {
    res.json({
        name: "Task API",
        version: "1.0.1",
        endpoints: ["/tasks", "/stats"]
    });
});

app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

app.get("/tasks", (req, res) => {
    const { search, done, sort } = req.query;

    const conditions = [];
    const params = [];

    if (search !== undefined) {
        conditions.push("title LIKE ?");
        params.push(`%${String(search)}%`);
    }

    if (done !== undefined) {
        conditions.push("done = ?");
        params.push(String(done).toLowerCase() === "true" ? 1 : 0);
    }

    const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
    const orderBy = sort === "title" ? "title COLLATE NOCASE" : "id";

    const rows = db.prepare(`SELECT id, title, done FROM tasks${where} ORDER BY ${orderBy}`).all(...params);

    res.json({
        tasks: rows.map(toTask)
    });
});

app.get("/stats", (req, res) => {
    const stats = db.prepare(`
        SELECT
            COUNT(*) AS total,
            COUNT(CASE WHEN done = 1 THEN 1 END) AS completed,
            COUNT(CASE WHEN done = 0 THEN 1 END) AS pending
        FROM tasks
    `).get();

    res.json(stats);
});

app.post("/tasks", (req, res) => {
    const { title } = req.body ?? {};

    if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ error: "Title is required" });
    }

    const now = new Date().toISOString();

    const result = db.prepare(`
        INSERT INTO tasks (title, done, created_at, updated_at)
        VALUES (?, 0, ?, ?)
    `).run(title.trim(), now, now);

    const row = db.prepare("SELECT id, title, done FROM tasks WHERE id = ?").get(result.lastInsertRowid);

    res.status(201).json({
        task: toTask(row)
    });
});

app.get("/tasks/:id", (req, res) => {
    const taskId = Number(req.params.id);

    const row = db.prepare("SELECT id, title, done FROM tasks WHERE id = ?").get(taskId);

    if (!row) {
        return res.status(404).json({ error: "Task not found" });
    }

    res.json({
        task: toTask(row)
    });
});

app.put("/tasks/:id", (req, res) => {
    const taskId = Number(req.params.id);

    const row = db.prepare("SELECT id, title, done FROM tasks WHERE id = ?").get(taskId);

    if (!row) {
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
        updates.push("title = ?");
        values.push(title.trim());
    }

    if (done !== undefined) {
        updates.push("done = ?");
        values.push(done ? 1 : 0);
    }

    updates.push("updated_at = ?");
    values.push(new Date().toISOString(), taskId);

    db.prepare(`UPDATE tasks SET ${updates.join(", ")} WHERE id = ?`).run(...values);

    const updated = db.prepare("SELECT id, title, done FROM tasks WHERE id = ?").get(taskId);

    res.json({
        task: toTask(updated)
    });
});

app.delete("/tasks/:id", (req, res) => {
    const taskId = Number(req.params.id);

    const result = db.prepare("DELETE FROM tasks WHERE id = ?").run(taskId);

    if (result.changes === 0) {
        return res.status(404).json({ error: "Task not found" });
    }

    res.status(204).send();
});

app.use("/docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});
