-- CreateEnum
CREATE TYPE "MentorFeedback" AS ENUM ('HELPFUL', 'NOT_HELPFUL');

-- CreateTable
CREATE TABLE "MentorInteraction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "language" TEXT,
    "prompt" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "feedback" "MentorFeedback",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MentorInteraction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MentorInteraction_userId_createdAt_idx" ON "MentorInteraction"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "MentorInteraction_provider_createdAt_idx" ON "MentorInteraction"("provider", "createdAt");

-- AddForeignKey
ALTER TABLE "MentorInteraction" ADD CONSTRAINT "MentorInteraction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
