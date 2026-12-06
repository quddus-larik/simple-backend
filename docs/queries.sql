-- Run these against the Postgres database, for example:
-- docker compose exec db psql -U admin -d tasks
-- The last two statements change data: try them on a copy first.

-- List every task
SELECT * FROM tasks;

-- Show only completed tasks
SELECT * FROM tasks WHERE done = TRUE;

-- Count all tasks
SELECT COUNT(*) FROM tasks;

-- Mark every task as completed
UPDATE tasks SET done = TRUE;

-- Delete all completed tasks
DELETE FROM tasks WHERE done = TRUE;
