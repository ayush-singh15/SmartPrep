// SmartPrep Multi-Track Progress & Streak Utilities
// Centralizes per-(userId, goalId) Progress resolution so switching career goals
// never destroys previously earned stage completions or mastered topics.

import { prisma } from './prisma.js'
import { resolveEffectiveRole } from './auth.js'

export async function resolveActiveGoalId(userId: string, preferredGoalId?: string | null): Promise<string> {
  if (preferredGoalId) return preferredGoalId
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: { currentGoalId: true },
  })
  if (profile?.currentGoalId) return profile.currentGoalId

  const latestProgress = await prisma.progress.findFirst({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    select: { goalId: true },
  })
  return latestProgress?.goalId || 'backend-developer'
}

export async function getOrCreateTrackProgress(userId: string, explicitGoalId?: string | null) {
  const goalId = await resolveActiveGoalId(userId, explicitGoalId)

  const existing = await prisma.progress.findUnique({
    where: { userId_goalId: { userId, goalId } },
    include: { goal: true, currentStage: true },
  })
  if (existing) return existing

  // Ensure goal exists before creating progress; fall back to first implemented goal if needed
  let targetGoal = await prisma.goal.findUnique({ where: { id: goalId } })
  if (!targetGoal) {
    targetGoal = await prisma.goal.findFirst({
      where: { implemented: true },
      orderBy: { order: 'asc' },
    })
  }
  if (!targetGoal) return null

  const stages = await prisma.stage.findMany({
    where: { goalId: targetGoal.id },
    orderBy: { stageNumber: 'asc' },
    select: { id: true, topics: true },
  })

  // Recover any existing StageProgress rows for this user + goal
  const completedStageRows = stages.length
    ? await prisma.stageProgress.findMany({
        where: {
          userId,
          stageId: { in: stages.map((s) => s.id) },
          completed: true,
        },
        select: { stageId: true },
      })
    : []

  const completedSet = new Set(completedStageRows.map((r) => r.stageId))
  const completedStages = stages.filter((s) => completedSet.has(s.id)).map((s) => s.id)
  const nextStage = stages.find((s) => !completedSet.has(s.id)) || null
  const overallPercent = stages.length > 0 ? Math.round((completedStages.length / stages.length) * 100) : 0
  const recoveredTopics = Array.from(
    new Set(stages.filter((s) => completedSet.has(s.id)).flatMap((s) => s.topics))
  )

  // Carry over user-level streak/weeklyHours from most recent track if available
  const sibling = await prisma.progress.findFirst({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    select: { weeklyHours: true, weeklyTarget: true, streak: true, bestStreak: true, lastActivityAt: true },
  })

  return prisma.progress.upsert({
    where: { userId_goalId: { userId, goalId: targetGoal.id } },
    update: {},
    create: {
      userId,
      goalId: targetGoal.id,
      currentStageId: nextStage?.id ?? null,
      completedStages,
      overallPercent,
      weeklyHours: sibling?.weeklyHours ?? 0,
      weeklyTarget: sibling?.weeklyTarget ?? 8,
      streak: sibling?.streak ?? 0,
      bestStreak: sibling?.bestStreak ?? 0,
      lastActivityAt: sibling?.lastActivityAt ?? null,
      masteredTopics: recoveredTopics,
    },
    include: { goal: true, currentStage: true },
  })
}

export function computeUpdatedStreak(
  currentStreak: number,
  previousActivityDate: Date | null | undefined,
  now = new Date()
): number {
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)

  if (!previousActivityDate) return 1

  const prev = new Date(previousActivityDate)
  prev.setHours(0, 0, 0, 0)

  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  if (prev.getTime() === today.getTime()) {
    return Math.max(1, currentStreak)
  }
  if (prev.getTime() === yesterday.getTime()) {
    return Math.max(1, currentStreak) + 1
  }
  return 1
}

export function formatUserWithActiveProgress<
  T extends {
    passwordHash?: string
    profile?: { currentGoalId?: string | null } | null
    progresses?: any[]
  }
>(user: T) {
  const { passwordHash: _pw, progresses = [], ...rest } = user
  const activeGoalId = user.profile?.currentGoalId
  const activeProgress =
    (activeGoalId ? progresses.find((p) => p.goalId === activeGoalId) : null) ||
    progresses[0] ||
    null

  return {
    ...rest,
    role: resolveEffectiveRole(user as any),
    progress: activeProgress,
    allTrackProgress: progresses,
  }
}
