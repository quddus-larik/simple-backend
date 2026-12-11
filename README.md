# Task API

A small Express REST API backed by PostgreSQL. Tasks have an id, a title, a done flag, and timestamps. Accounts are local to this API: passwords are hashed with Node's built-in `scrypt`, and protected routes require a JWT issued by `POST /auth/login`.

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

The `users` table stores accounts:

| Column          | Type        | Notes                              |
| --------------- | ----------- | ---------------------------------- |
| `id`            | SERIAL      | Primary key, auto increment        |
| `email`         | TEXT        | Required, unique, stored lowercase |
| `password_hash` | TEXT        | `scrypt` hash, never the password  |
| `created_at`    | TIMESTAMPTZ | Set on insert                      |
| `updated_at`    | TIMESTAMPTZ | Set on insert and update           |

The `revoked_tokens` table makes logout effective before the token expires. It stores the token id (`jti`) and its expiry; expired rows are cleaned up during logout.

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

The API reads `.env` (copy `.env.example` if needed). Use `DATABASE_URL` or the `POSTGRES_*` variables in that file. `JWT_SECRET` is required; set it to a long random value. `JWT_EXPIRES_IN` is optional and defaults to `1h`. `npm run dev` uses nodemon; `npm start` runs `node index.js`.

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Authentication

Authentication is local to this API, not delegated to a hosted provider.

1. `POST /auth/signup` creates an account. The password is hashed with `scrypt` before it is stored.
2. `POST /auth/login` checks the password and returns a signed JWT.
3. Send the token to protected routes as `Authorization: Bearer <token>`.
4. `POST /auth/logout` revokes the token id, so the same token is rejected even before its expiry.

The token is signed with `JWT_SECRET` and expires after `JWT_EXPIRES_IN` (`1h` by default). Missing, invalid, expired, and revoked tokens all return `401`.

```bash
# Create an account
curl -X POST http://localhost:3000/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'

# Log in and capture the token
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"password123"}'

# Use the token
curl http://localhost:3000/protected/profile \
  -H "Authorization: Bearer <token>"

# Revoke it
curl -X POST http://localhost:3000/auth/logout \
  -H "Authorization: Bearer <token>"
```

In Swagger UI at <http://localhost:3000/docs>, click **Authorize**, paste the token, and the `/protected` routes will send the bearer header for you.

## API

| Method | Path                  | Auth   | Description                              |
| ------ | --------------------- | ------ | ---------------------------------------- |
| GET    | `/`                   | No     | API name and version                     |
| GET    | `/health`             | No     | Health check, including a database query |
| POST   | `/auth/signup`        | No     | Create an account (`201`, `400`, `409`)  |
| POST   | `/auth/login`         | No     | Log in and receive a JWT (`200`, `400`, `401`) |
| POST   | `/auth/logout`        | Bearer | Revoke the current token (`204`, `401`)  |
| GET    | `/public/info`        | No     | Public information (`200`)               |
| GET    | `/protected/profile`  | Bearer | Current user (`200`, `401`)              |
| GET    | `/protected/dashboard`| Bearer | User plus task statistics (`200`, `401`) |
| GET    | `/tasks`              | No     | List tasks                               |
| GET    | `/tasks/{id}`         | No     | Get one task                             |
| POST   | `/tasks`              | No     | Create a task (`title` is required)      |
| PUT    | `/tasks/{id}`         | No     | Update `title` and/or `done`             |
| DELETE | `/tasks/{id}`         | No     | Delete a task                            |
| GET    | `/stats`              | No     | Task counts computed with SQL `COUNT()`  |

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
