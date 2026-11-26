# Task API

A small Express REST API backed by SQLite. Tasks have an id, a title, a done flag, and timestamps.

## Why SQLite?

- Zero configuration: no database server to install, configure, or run.
- The whole database is a single file, which makes it easy to inspect and back up.
- Data survives server restarts, unlike the in-memory array this project started with.
- SQL transactions and constraints come built in, so inserts and updates stay consistent.
- It is a good fit for a small API with one local database file.

## Where the database is stored

The database file is `tasks.db` in the project root, next to `index.js`. It is created automatically when the app starts if it does not exist. The file is listed in `.gitignore`, so a fresh clone starts with no database; running the app creates one.

On startup the app:

1. Creates the `tasks` table if needed.
2. Inserts three example tasks only if the table is empty.

The table columns are:

| Column       | Type    | Notes                          |
| ------------ | ------- | ------------------------------ |
| `id`         | INTEGER | Primary key, auto increment    |
| `title`      | TEXT    | Required                       |
| `done`       | INTEGER | `1` for done, `0` for not done |
| `created_at` | TEXT    | Timestamp set on insert        |
| `updated_at` | TEXT    | Timestamp set on insert/update |

## How to start the project

```bash
npm install
npm run dev
```

Use `npm start` instead to run with nodemon. The server listens on <http://localhost:3000>, and the Swagger UI is at <http://localhost:3000/docs>.

## API

| Method | Path                | Description                              |
| ------ | ------------------- | ---------------------------------------- |
| GET    | `/`                 | API name and version                     |
| GET    | `/health`           | Health check                             |
| GET    | `/tasks`            | List tasks                               |
| GET    | `/tasks/{id}`       | Get one task                             |
| POST   | `/tasks`            | Create a task (`title` is required)      |
| PUT    | `/tasks/{id}`       | Update `title` and/or `done`             |
| DELETE | `/tasks/{id}`       | Delete a task                            |
| GET    | `/stats`            | Task counts computed with SQL `COUNT()`  |

List queries support `?search=milk` (SQL `LIKE`), `?done=true` (SQL `WHERE done = 1`), and `?sort=title` (alphabetical order). All three can be combined.

## Database viewer

![DB Browser for SQLite showing the tasks table](docs/db-browser-screenshot.png)

Open `tasks.db` in [DB Browser for SQLite](https://sqlitebrowser.org/) to browse or edit the data directly. Changes made there are visible through the API immediately because every request reads the database.

## Example SQL query

Show only completed tasks:

```sql
SELECT * FROM tasks WHERE done = 1;
```

More queries from the SQLite exercise are in [`docs/queries.sql`](docs/queries.sql).
