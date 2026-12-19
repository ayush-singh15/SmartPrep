// SmartPrep System Routes
// Health, reset, admin utilities

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { resetSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { requireRole } from '../middleware/auth.js'
import { getLiveLoadSnapshot } from '../lib/telemetry.js'
import { getOrLoadCached } from '../lib/runtime-cache.js'
import { hasDistributedRateLimit } from '../lib/distributed-rate-limit.js'
import { getMentorProviderStatus } from '../services/mentor-agent.js'

const router = Router()
const MAX_AUDIT_LIMIT = 100
const MAX_AUDIT_OFFSET = 100_000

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

router.post('/reset', requireRole('ADMIN'), validateBody(resetSchema), asyncHandler(async (req: Request, res: Response) => {
  // Only allow in development or with explicit env flag
  if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_RESET !== 'true') {
    res.status(HttpStatus.FORBIDDEN).json(
      createErrorResponse(ErrorCodes.FORBIDDEN, 'Reset is disabled on this server', HttpStatus.FORBIDDEN)
    )
    return
  }

  // Delete all user data atomically (keep goals, stages, questions)
  await prisma.$transaction([
    prisma.mentorInteraction.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.codeExecution.deleteMany(),
    prisma.diagnosticAttempt.deleteMany(),
    prisma.weakArea.deleteMany(),
    prisma.gamification.deleteMany(),
    prisma.practiceAttempt.deleteMany(),
    prisma.practiceItem.deleteMany(),
    prisma.activity.deleteMany(),
    prisma.studySession.deleteMany(),
    prisma.stageProgress.deleteMany(),
    prisma.progress.deleteMany(),
    prisma.profile.deleteMany(),
    prisma.refreshToken.deleteMany(),
    prisma.user.deleteMany(),
  ])

  res.json(successResponse({
    message: 'Database reset to initial state successfully',
  }, 'Demo data reset complete'))
}))

// ============================================
// LIVE SYSTEM & LOAD TELEMETRY OVERVIEW (STRICT ADMIN ONLY)
// ============================================

router.get('/overview', requireRole('ADMIN'), asyncHandler(async (req: Request, res: Response) => {
  const load = getLiveLoadSnapshot()
  const mentorStatus = getMentorProviderStatus()

  const dbMetrics = await getOrLoadCached('system:overview-db', 15_000, async () => {
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

    const [
      totalUsers,
      activeUsers24h,
      totalSessions,
      weeklySessionsAgg,
      totalPractice,
      solvedPractice,
      totalCodeRuns,
      totalMentorCalls,
      helpfulMentorCalls,
      ratedMentorCalls,
      goals,
      groupedProgress,
      recentActivity,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { lastLoginAt: { gte: dayAgo } } }),
      prisma.studySession.count(),
      prisma.studySession.aggregate({
        where: { completedAt: { gte: weekAgo } },
        _count: { _all: true },
        _sum: { durationMinutes: true },
      }),
      prisma.practiceItem.count(),
      prisma.practiceItem.count({ where: { status: 'DONE' } }),
      prisma.codeExecution.count(),
      prisma.mentorInteraction.count(),
      prisma.mentorInteraction.count({ where: { feedback: 'HELPFUL' } }),
      prisma.mentorInteraction.count({ where: { feedback: { not: null } } }),
      prisma.goal.findMany({ select: { id: true, title: true } }),
      prisma.progress.groupBy({ by: ['goalId'], _count: { _all: true } }),
      prisma.activity.findMany({
        orderBy: { createdAt: 'desc' },
        take: 12,
        select: {
          id: true,
          text: true,
          color: true,
          createdAt: true,
          user: {
            select: {
              name: true,
              username: true,
              profile: { select: { currentGoalId: true } },
            },
          },
        },
      }),
    ])

    const countMap = new Map(groupedProgress.map((r) => [r.goalId, r._count._all]))
    const goalDistribution = goals
      .map((g) => ({
        goalId: g.id,
        title: g.title,
        learners: countMap.get(g.id) || 0,
      }))
      .sort((a, b) => b.learners - a.learners)

    return {
      users: {
        total: totalUsers,
        active24h: activeUsers24h,
      },
      study: {
        totalSessions,
        sessionsThisWeek: weeklySessionsAgg._count._all || 0,
        hoursThisWeek: Math.round(((weeklySessionsAgg._sum.durationMinutes || 0) / 60) * 10) / 10,
      },
      practice: {
        totalItems: totalPractice,
        solvedItems: solvedPractice,
        completionPct: totalPractice > 0 ? Math.round((solvedPractice / totalPractice) * 100) : 0,
        codeExecutions: totalCodeRuns,
      },
      aiMentor: {
        totalInteractions: totalMentorCalls,
        ratedInteractions: ratedMentorCalls,
        helpfulCount: helpfulMentorCalls,
        helpfulPct: ratedMentorCalls > 0 ? Math.round((helpfulMentorCalls / ratedMentorCalls) * 100) : 100,
      },
      goalDistribution,
      recentActivity: recentActivity.map((a) => ({
        id: a.id,
        actor: a.user?.name ? `${a.user.name.split(' ')[0]} (@${a.user.username})` : 'Student',
        goalId: a.user?.profile?.currentGoalId || 'backend-developer',
        text: a.text,
        color: a.color,
        createdAt: a.createdAt,
      })),
    }
  })

  res.setHeader('Cache-Control', 'private, no-cache')
  res.json(
    successResponse({
      viewerRole: req.user?.role || 'STUDENT',
      load,
      infrastructure: {
        database: 'Neon Serverless PostgreSQL (PgBouncer Pooled)',
        distributedRateLimit: hasDistributedRateLimit,
        aiMentor: mentorStatus,
      },
      metrics: dbMetrics,
      timestamp: new Date().toISOString(),
    })
  )
}))

// ============================================
// SYSTEM STATS (admin only)
// ============================================

router.get('/stats', requireRole('ADMIN'), asyncHandler(async (req: Request, res: Response) => {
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

  // Get goal distribution in 2 queries instead of N+1
  const [goals, groupedProgress] = await Promise.all([
    prisma.goal.findMany({ select: { id: true, title: true } }),
    prisma.progress.groupBy({ by: ['goalId'], _count: { _all: true } }),
  ])

  const countMap = new Map(groupedProgress.map((row) => [row.goalId, row._count._all]))
  const goalStats = goals.map((g) => ({
    goalId: g.id,
    title: g.title,
    count: countMap.get(g.id) || 0,
  }))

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

router.get('/audit-logs', requireRole('ADMIN'), asyncHandler(async (req: Request, res: Response) => {
  if (req.user?.role !== 'ADMIN') {
    res.status(HttpStatus.FORBIDDEN).json(
      createErrorResponse(ErrorCodes.INSUFFICIENT_ROLE, 'Admin access required', HttpStatus.FORBIDDEN)
    )
    return
  }

  const { userId, action } = req.query
  const parsedLimit = Number.parseInt(String(req.query.limit ?? '50'), 10)
  const parsedOffset = Number.parseInt(String(req.query.offset ?? '0'), 10)
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), MAX_AUDIT_LIMIT) : 50
  const offset = Number.isFinite(parsedOffset) ? Math.min(Math.max(parsedOffset, 0), MAX_AUDIT_OFFSET) : 0

  const where: any = {}
  if (userId) where.userId = userId
  if (action) where.action = action

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.auditLog.count({ where }),
  ])

  res.json(successResponse({
    logs,
    pagination: {
      total,
      limit,
      offset,
    },
  }))
}))

export default router
