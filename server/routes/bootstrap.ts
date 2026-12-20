// SmartPrep Single-Wave Bootstrap Route
// Consolidates 4 startup API calls (goals + profile + progress + practice)
// into 1 warm invocation and 1 parallel database wave for sub-second boot
// and 4x lower serverless/database load at 1,000+ concurrent users.

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { prisma } from '../lib/prisma.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { formatUserWithActiveProgress, getOrCreateTrackProgress } from '../lib/progress-helper.js'
import { fetchCachedGoalsCatalog } from './goals.js'

const router = Router()

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const userId = req.userId
  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)

  const [catalogGoals, customGoals, user, activity, sessions, weakAreas, practice, attempts] = await Promise.all([
    fetchCachedGoalsCatalog(),
    prisma.goal.findMany({
      where: { createdByUserId: userId },
      orderBy: { createdAt: 'desc' },
      include: {
        stages: {
          orderBy: { stageNumber: 'asc' },
        },
        _count: {
          select: { stages: true },
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        progresses: {
          include: {
            goal: true,
            currentStage: {
              select: { id: true, stageNumber: true, code: true, title: true, subtitle: true },
            },
          },
          orderBy: { updatedAt: 'desc' },
        },
        gamification: true,
      },
    }),
    prisma.activity.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 15,
    }),
    prisma.studySession.findMany({
      where: { userId },
      orderBy: { completedAt: 'desc' },
      take: 30,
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
      where: { userId, resolved: false },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    prisma.practiceItem.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.practiceAttempt.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
  ])

  if (!user) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const formattedUser = formatUserWithActiveProgress(user)
  let activeProgress: any = formattedUser.progress || null
  if (!activeProgress) {
    activeProgress = await getOrCreateTrackProgress(userId, user.profile?.currentGoalId)
  }

  const weeklyMinutes = sessions
    .filter((s) => s.completedAt >= weekAgo)
    .reduce((sum, s) => sum + s.durationMinutes, 0)
  const computedWeeklyHours = Math.round((weeklyMinutes / 60) * 10) / 10
  const effectiveWeeklyHours = Math.max(activeProgress?.weeklyHours || 0, computedWeeklyHours)

  res.setHeader('Cache-Control', 'private, no-cache')
  res.json(
    successResponse({
      goals: [...customGoals, ...catalogGoals],
      user: formattedUser,
      progress: activeProgress ? { ...activeProgress, weeklyHours: effectiveWeeklyHours } : null,
      allTrackProgress: user.progresses,
      activity,
      sessions,
      weakAreas,
      weeklyHours: effectiveWeeklyHours,
      practice,
      attempts,
    })
  )
}))

export default router
