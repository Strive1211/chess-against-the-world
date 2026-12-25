-- This is an empty migration.-- Enforce one unfinished game per user
CREATE UNIQUE INDEX "Game_one_active_per_user"
ON "Game" ("userId")
WHERE "result" = 'IN_PROGRESS';