// SmartPrep System Routes
// Health, reset, admin utilities

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { resetSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'

const router = Router()

// ============================================
// HEALTH CHECK (detailed)
// ============================================

router.get('/health', asyncHandler(async (_req: Request, res: Response) => {
  // Check database connection
  let dbStatus = 'connected'
  try {
    await prisma.$queryRaw`SELECT 1`
  } catch {
    dbStatus = 'disconnected'
  }

  res.json(successResponse({
    status: 'ok',
    service: 'SmartPrep API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    database: dbStatus,
    environment: process.env.NODE_ENV || 'development',
  }))
}))

// ============================================
// RESET DEMO DATA (protected by env flag)
// ============================================

router.post('/reset', validateBody(resetSchema), asyncHandler(async (req: Request, res: Response) => {
  // Only allow in development or with explicit env flag
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_RESET !== 'true') {
    res.status(HttpStatus.FORBIDDEN).json(
      createErrorResponse(ErrorCodes.FORBIDDEN, 'Reset is disabled on this server', HttpStatus.FORBIDDEN)
    )
    return
  }

  // Delete all user data (keep goals, stages, questions)
  await prisma.auditLog.deleteMany()
  await prisma.codeExecution.deleteMany()
  await prisma.diagnosticAttempt.deleteMany()
  await prisma.weakArea.deleteMany()
  await prisma.gamification.deleteMany()
  await prisma.practiceAttempt.deleteMany()
  await prisma.practiceItem.deleteMany()
  await prisma.activity.deleteMany()
  await prisma.studySession.deleteMany()
  await prisma.stageProgress.deleteMany()
  await prisma.progress.deleteMany()
  await prisma.profile.deleteMany()
  await prisma.refreshToken.deleteMany()
  await prisma.user.deleteMany()

  res.json(successResponse({
    message: 'Database reset to initial state successfully',
  }, 'Demo data reset complete'))
}))

// ============================================
// SYSTEM STATS (admin only)
// ============================================

router.get('/stats', asyncHandler(async (req: Request, res: Response) => {
  // Check admin role
  if (req.user?.role !== 'ADMIN') {
    res.status(HttpStatus.FORBIDDEN).json(
      createErrorResponse(ErrorCodes.INSUFFICIENT_ROLE, 'Admin access required', HttpStatus.FORBIDDEN)
    )
    return
  }

  const [
    userCount,
    activeUsersToday,
    totalSessions,
    totalPracticeItems,
    totalCodeExecutions,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({
      where: { lastLoginAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } },
    }),
    prisma.studySession.count(),
    prisma.practiceItem.count(),
    prisma.codeExecution.count(),
  ])

  // Get goal distribution
  const goals = await prisma.goal.findMany({
    select: { id: true, title: true },
  })

  const goalStats = await Promise.all(goals.map(async g => ({
    goalId: g.id,
    title: g.title,
    count: await prisma.progress.count({ where: { goalId: g.id } }),
  })))

  res.json(successResponse({
    users: { total: userCount, activeToday: activeUsersToday },
    sessions: totalSessions,
    practiceItems: totalPracticeItems,
    codeExecutions: totalCodeExecutions,
    goals: goalStats,
  }))
}))

// ============================================
// AUDIT LOGS (admin only)
// ============================================

router.get('/audit-logs', asyncHandler(async (req: Request, res: Response) => {
  if (req.user?.role !== 'ADMIN') {
    res.status(HttpStatus.FORBIDDEN).json(
      createErrorResponse(ErrorCodes.INSUFFICIENT_ROLE, 'Admin access required', HttpStatus.FORBIDDEN)
    )
    return
  }

  const { limit = '50', offset = '0', userId, action } = req.query

  const where: any = {}
  if (userId) where.userId = userId
  if (action) where.action = action

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
      skip: parseInt(offset as string),
    }),
    prisma.auditLog.count({ where }),
  ])

  res.json(successResponse({
    logs,
    pagination: {
      total,
      limit: parseInt(limit as string),
      offset: parseInt(offset as string),
    },
  }))
}))

export default router
