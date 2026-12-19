-- Preserve independent student progress per career goal track (non-destructive)
DROP INDEX IF EXISTS "Progress_userId_key";

CREATE UNIQUE INDEX IF NOT EXISTS "Progress_userId_goalId_key" ON "Progress"("userId", "goalId");
