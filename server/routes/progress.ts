// SmartPrep Progress & Leaderboard Routes
// Active track progress, accurate streak & XP session logging, single-query weekly stats, and Neon leaderboard

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { logSessionSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { computeUpdatedStreak, getOrCreateTrackProgress } from '../lib/progress-helper.js'
import { getOrLoadCached } from '../lib/runtime-cache.js'

const router = Router()

function toLocalDayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// ============================================
// GET PROGRESS
// ============================================

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const progress = await getOrCreateTrackProgress(req.userId)
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)

  const [activity, sessions, weakAreas, allTrackProgress] = await Promise.all([
    prisma.activity.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    prisma.studySession.findMany({
      where: { userId: req.userId },
      orderBy: { completedAt: 'desc' },
      take: 40,
      select: {
        id: true,
        userId: true,
        stageId: true,
        durationMinutes: true,
        completedAt: true,
        stage: {
          select: { id: true, title: true, stageNumber: true, code: true },
        },
      },
    }),
    prisma.weakArea.findMany({
      where: { userId: req.userId, resolved: false },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.progress.findMany({
      where: { userId: req.userId },
      orderBy: { updatedAt: 'desc' },
    }),
  ])

  const weeklyMinutes = sessions
    .filter((s) => s.completedAt >= weekAgo)
    .reduce((sum, s) => sum + s.durationMinutes, 0)
  const computedWeeklyHours = Math.round((weeklyMinutes / 60) * 10) / 10
  const effectiveWeeklyHours = Math.max(progress.weeklyHours || 0, computedWeeklyHours)

  res.json(successResponse({
    progress: { ...progress, weeklyHours: effectiveWeeklyHours },
    allTrackProgress,
    activity,
    sessions,
    weakAreas,
    weeklyHours: effectiveWeeklyHours,
  }))
}))

// ============================================
// LOG STUDY SESSION
// ============================================

router.post('/session', validateBody(logSessionSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { durationMinutes, stageId, note } = req.body

  const progress = await getOrCreateTrackProgress(req.userId)
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // IMPORTANT: Fetch previous session BEFORE inserting the new session so streak logic compares against prior study day
  const previousSession = await prisma.studySession.findFirst({
    where: { userId: req.userId },
    orderBy: { completedAt: 'desc' },
    select: { completedAt: true },
  })

  const targetStageId = stageId || progress.currentStageId || null
  const newStreak = computeUpdatedStreak(
    progress.streak || 0,
    previousSession?.completedAt || progress.lastActivityAt
  )

  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)
  const priorWeekAgg = await prisma.studySession.aggregate({
    where: { userId: req.userId, completedAt: { gte: weekAgo } },
    _sum: { durationMinutes: true },
  })
  const rollingMinutes = (priorWeekAgg._sum.durationMinutes || 0) + durationMinutes
  const newWeeklyHours = Math.round((rollingMinutes / 60) * 10) / 10
  const xpEarned = Math.max(5, Math.round((durationMinutes / 60) * 20)) // +20 XP per study hour (min +5 XP)

  const labelSuffix = note ? ` — ${note}` : ''
  const timeFormatted = new Date().toLocaleString([], {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })

  const { session, updatedProgress, gamification } = await prisma.$transaction(async (tx) => {
    const createdSession = await tx.studySession.create({
      data: {
        userId: req.userId!,
        durationMinutes,
        stageId: targetStageId,
      },
      include: { stage: true },
    })

    const nextProgress = await tx.progress.update({
      where: { userId_goalId: { userId: req.userId!, goalId: progress.goalId } },
      data: {
        weeklyHours: newWeeklyHours,
        streak: newStreak,
        bestStreak: Math.max(progress.bestStreak || 0, newStreak),
        lastActivityAt: new Date(),
      },
      include: { goal: true, currentStage: true },
    })

    const nextGamification = await tx.gamification.upsert({
      where: { userId: req.userId! },
      update: {
        xp: { increment: xpEarned },
        streak: Math.max(newStreak, 1),
        bestStreak: Math.max(progress.bestStreak || 0, newStreak),
      },
      create: {
        userId: req.userId!,
        xp: xpEarned,
        streak: newStreak,
        bestStreak: newStreak,
      },
    })

    await tx.activity.create({
      data: {
        userId: req.userId!,
        text: `Focus Session: ${durationMinutes}m (+${xpEarned} XP)${labelSuffix}`,
        time: timeFormatted,
        color: 'primary',
        metadata: note ? { note, durationMinutes, xpEarned } : { durationMinutes, xpEarned },
      },
    })

    return { session: createdSession, updatedProgress: nextProgress, gamification: nextGamification }
  })

  res.json(successResponse({
    progress: updatedProgress,
    session,
    gamification,
    xpEarned,
  }, 'Session logged successfully'))
}))

// ============================================
// GET WEEKLY STATS (Single DB query, zero N+1)
// ============================================

router.get('/weekly', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const progress = await getOrCreateTrackProgress(req.userId)
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const days = 7
  const startWindow = new Date()
  startWindow.setDate(startWindow.getDate() - (days - 1))
  startWindow.setHours(0, 0, 0, 0)

  const recentSessions = await prisma.studySession.findMany({
    where: {
      userId: req.userId,
      completedAt: { gte: startWindow },
    },
    select: { completedAt: true, durationMinutes: true },
  })

  const buckets = new Map<string, { minutes: number; count: number }>()
  for (const s of recentSessions) {
    const key = toLocalDayKey(new Date(s.completedAt))
    const prev = buckets.get(key) || { minutes: 0, count: 0 }
    buckets.set(key, { minutes: prev.minutes + s.durationMinutes, count: prev.count + 1 })
  }

  const dailyStats = []
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    date.setHours(0, 0, 0, 0)
    const key = toLocalDayKey(date)
    const bucket = buckets.get(key) || { minutes: 0, count: 0 }

    dailyStats.push({
      date: key,
      day: date.toLocaleDateString([], { weekday: 'short' }),
      minutes: bucket.minutes,
      hours: Math.round((bucket.minutes / 60) * 10) / 10,
      sessions: bucket.count,
    })
  }

  const totalWeeklyMinutes = dailyStats.reduce((sum, d) => sum + d.minutes, 0)
  const weeklyPct = Math.round((totalWeeklyMinutes / 60 / (progress.weeklyTarget || 8)) * 100)

  res.json(successResponse({
    dailyStats,
    totalMinutes: totalWeeklyMinutes,
    totalHours: Math.round((totalWeeklyMinutes / 60) * 10) / 10,
    targetHours: progress.weeklyTarget,
    weeklyPct,
    streak: progress.streak,
  }))
}))

// ============================================
// CAMPUS LEADERBOARD (Live Neon DB Standings)
// ============================================

router.get('/leaderboard', asyncHandler(async (req: Request, res: Response) => {
  const users = await getOrLoadCached('leaderboard:top50', 30_000, () =>
    prisma.user.findMany({
      take: 50,
      select: {
        id: true,
        name: true,
        username: true,
        profile: {
          select: { currentGoalId: true, branch: true, year: true },
        },
        gamification: {
          select: { xp: true, solvedCount: true, streak: true, badges: true },
        },
        progresses: {
          orderBy: { updatedAt: 'desc' },
          take: 1,
          select: { goalId: true, weeklyHours: true, streak: true, overallPercent: true },
        },
      },
    })
  )

  const entries = users
    .map((u) => {
      const activeProg = u.progresses[0]
      const baseXp = u.gamification?.xp || 0
      const streak = Math.max(u.gamification?.streak || 0, activeProg?.streak || 0)
      const weeklyHours = activeProg?.weeklyHours || 0
      const compositeXp = baseXp + streak * 10 + Math.round(weeklyHours * 20)
      return {
        userId: u.id,
        name: u.name,
        handle: `@${u.username}`,
        goalId: u.profile?.currentGoalId || activeProg?.goalId || 'backend-developer',
        branch: u.profile?.branch || 'CSE',
        xp: compositeXp,
        solved: u.gamification?.solvedCount || 0,
        streak,
        weeklyHours,
        overallPercent: activeProg?.overallPercent || 0,
        isCurrentUser: u.id === req.userId,
      }
    })
    .sort((a, b) => b.xp - a.xp || b.solved - a.solved || a.name.localeCompare(b.name))
    .slice(0, 25)
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }))

  const currentUserEntry = entries.find((e) => e.isCurrentUser) || null

  res.json(successResponse({
    leaderboard: entries,
    currentUserRank: currentUserEntry?.rank ?? null,
    updatedAt: new Date().toISOString(),
  }))
}))

export default router
