# Task API

A small Express REST API backed by PostgreSQL. Tasks have an id, a title, a done flag, and timestamps.

## Why PostgreSQL?

- Real relational constraints and types, including a native `BOOLEAN` column and timestamps.
- Handles concurrent requests safely, unlike a single-file database.
- Runs cleanly in a container, so the database matches production with one command.
- Data lives outside the app container, so rebuilding or redeploying the API never loses tasks.
- The SQL used here (filters, `COUNT`, `ILIKE`) is standard and easy to extend later.

## Where the database is stored

PostgreSQL 18 runs in the `db` service. Its data lives in the named Docker volume `pgdata`, mounted at `/var/lib/postgresql` inside the container (the correct mount path for the PostgreSQL 18 image). The volume survives `docker compose down` and container rebuilds.

On first start, `db/init.sql` creates the `tasks` table and inserts three example tasks if the table is empty. The app also creates the table if needed, so it works even if the init script is skipped.

Table columns:

| Column       | Type        | Notes                          |
| ------------ | ----------- | ------------------------------ |
| `id`         | SERIAL      | Primary key, auto increment    |
| `title`      | TEXT        | Required                       |
| `done`       | BOOLEAN     | `TRUE` or `FALSE`              |
| `created_at` | TIMESTAMPTZ | Set on insert                  |
| `updated_at` | TIMESTAMPTZ | Set on insert and update       |

## How to start the project

The quickest path starts the API and the database together:

```bash
docker compose up --build
```

The API listens on <http://localhost:3000>, and the Swagger UI is at <http://localhost:3000/docs>.

Useful commands:

```bash
docker compose down        # stop, keep data
docker compose down -v     # stop and delete the pgdata volume
docker compose logs -f app # follow API logs
```

### Run the API locally instead

Start only PostgreSQL:

```bash
docker compose up -d db
npm install
npm run dev
```

The API reads `.env` (copy `.env.example` if needed). Use `DATABASE_URL` or the `POSTGRES_*` variables in that file. `npm run dev` uses nodemon; `npm start` runs `node index.js`.

## API

| Method | Path                | Description                              |
| ------ | ------------------- | ---------------------------------------- |
| GET    | `/`                 | API name and version                     |
| GET    | `/health`           | Health check, including a database query |
| GET    | `/tasks`            | List tasks                               |
| GET    | `/tasks/{id}`       | Get one task                             |
| POST   | `/tasks`            | Create a task (`title` is required)      |
| PUT    | `/tasks/{id}`       | Update `title` and/or `done`             |
| DELETE | `/tasks/{id}`       | Delete a task                            |
| GET    | `/stats`            | Task counts computed with SQL `COUNT()`  |

List queries support `?search=milk` (SQL `ILIKE`), `?done=true` (SQL `WHERE done = TRUE`), and `?sort=title` (alphabetical). All three can be combined.

## Inspecting the database

Open a `psql` shell in the database container:

```bash
docker compose exec db psql -U admin -d tasks
```

Then try the example query below, or run the statements in [`docs/queries.sql`](docs/queries.sql).

## Example SQL query

Show only completed tasks:

```sql
SELECT * FROM tasks WHERE done = TRUE;
```

Changes made directly in PostgreSQL are visible through the API immediately because every request queries the database.
