// SmartPrep Progress Routes
// Get progress, log study sessions

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { logSessionSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'

const router = Router()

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

  const progress = await prisma.progress.findUnique({
    where: { userId: req.userId },
    include: {
      goal: true,
      currentStage: true,
    },
  })

  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Get recent activity
  const activity = await prisma.activity.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
    take: 10,
  })

  // Get recent sessions
  const sessions = await prisma.studySession.findMany({
    where: { userId: req.userId },
    orderBy: { completedAt: 'desc' },
    take: 20,
    include: { stage: true },
  })

  // Get weak areas
  const weakAreas = await prisma.weakArea.findMany({
    where: { userId: req.userId, resolved: false },
    orderBy: { createdAt: 'desc' },
  })

  // Weekly stats
  const weekAgo = new Date()
  weekAgo.setDate(weekAgo.getDate() - 7)
  const weeklySessions = await prisma.studySession.findMany({
    where: {
      userId: req.userId,
      completedAt: { gte: weekAgo },
    },
  })
  const weeklyHours = weeklySessions.reduce((sum, s) => sum + s.durationMinutes / 60, 0)

  res.json(successResponse({
    progress,
    activity,
    sessions,
    weakAreas,
    weeklyHours: Math.round(weeklyHours * 10) / 10,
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

  const { durationMinutes, stageId } = req.body

  const progress = await prisma.progress.findUnique({ where: { userId: req.userId } })
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // If stageId not provided, use current stage
  const targetStageId = stageId || progress.currentStageId

  // Create session
  const session = await prisma.studySession.create({
    data: {
      userId: req.userId,
      durationMinutes,
      stageId: targetStageId,
    },
    include: { stage: true },
  })

  // Update weekly hours
  const hours = Math.round((durationMinutes / 60) * 10) / 10
  const newWeeklyHours = Math.round(((progress.weeklyHours || 0) + hours) * 10) / 10

  // Check streak
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)

  const lastSession = await prisma.studySession.findFirst({
    where: { userId: req.userId },
    orderBy: { completedAt: 'desc' },
  })

  let newStreak = progress.streak || 0
  if (lastSession) {
    const lastDate = new Date(lastSession.completedAt)
    lastDate.setHours(0, 0, 0, 0)
    if (lastDate.getTime() === yesterday.getTime()) {
      newStreak = (progress.streak || 0) + 1
    } else if (lastDate.getTime() !== today.getTime()) {
      newStreak = 1
    }
  } else {
    newStreak = 1
  }

  const updatedProgress = await prisma.progress.update({
    where: { userId: req.userId },
    data: {
      weeklyHours: newWeeklyHours,
      streak: newStreak,
      bestStreak: Math.max(progress.bestStreak || 0, newStreak),
      lastActivityAt: new Date(),
    },
  })

  // Log activity
  await prisma.activity.create({
    data: {
      userId: req.userId,
      text: `Focus Session: ${durationMinutes} min logged`,
      time: new Date().toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      color: 'primary',
    },
  })

  res.json(successResponse({
    progress: updatedProgress,
    session,
  }, 'Session logged successfully'))
}))

// ============================================
// GET WEEKLY STATS
// ============================================

router.get('/weekly', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const progress = await prisma.progress.findUnique({ where: { userId: req.userId } })
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Get sessions for last 7 days
  const days = 7
  const dailyStats = []

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date()
    date.setDate(date.getDate() - i)
    date.setHours(0, 0, 0, 0)
    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + 1)

    const sessions = await prisma.studySession.findMany({
      where: {
        userId: req.userId,
        completedAt: { gte: date, lt: nextDate },
      },
    })

    const totalMinutes = sessions.reduce((sum, s) => sum + s.durationMinutes, 0)
    dailyStats.push({
      date: date.toISOString().split('T')[0],
      day: date.toLocaleDateString([], { weekday: 'short' }),
      minutes: totalMinutes,
      hours: Math.round((totalMinutes / 60) * 10) / 10,
      sessions: sessions.length,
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

export default router
