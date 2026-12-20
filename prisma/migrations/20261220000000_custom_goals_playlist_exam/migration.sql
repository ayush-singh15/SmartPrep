-- Safe additive migration for Custom Goals, University Exam Mode & Playlist-Driven Daily Roadmaps
-- Idempotent so re-running never fails or alters existing career goal data.

ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "createdByUserId" TEXT;
ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'CAREER';
ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "university" TEXT;
ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "course" TEXT;
ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "examDate" TIMESTAMP(3);
ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "playlistUrl" TEXT;
ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "playlistTitle" TEXT;
ALTER TABLE "Goal" ADD COLUMN IF NOT EXISTS "dailyPlan" JSONB;

CREATE INDEX IF NOT EXISTS "Goal_createdByUserId_idx" ON "Goal"("createdByUserId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Goal_createdByUserId_fkey'
  ) THEN
    ALTER TABLE "Goal"
      ADD CONSTRAINT "Goal_createdByUserId_fkey"
      FOREIGN KEY ("createdByUserId")
      REFERENCES "User"("id")
      ON DELETE CASCADE
      ON UPDATE CASCADE;
  END IF;
END $$;
