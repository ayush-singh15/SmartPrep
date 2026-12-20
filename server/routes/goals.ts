// SmartPrep Goals Routes
// List goals & goal details with stampede-proof in-memory + Edge CDN caching

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { prisma } from '../lib/prisma.js'
import { successResponse } from '../lib/api-response.js'
import { getOrLoadCached } from '../lib/runtime-cache.js'

const router = Router()

const GOALS_TTL_MS = 5 * 60 * 1000 // 5 minutes in warm instance memory

export function fetchCachedGoalsCatalog() {
  return getOrLoadCached('goals:catalog', GOALS_TTL_MS, () =>
    prisma.goal.findMany({
      where: { implemented: true, createdByUserId: null },
      orderBy: { order: 'asc' },
      include: {
        stages: {
          orderBy: { stageNumber: 'asc' },
          select: {
            id: true,
            stageNumber: true,
            title: true,
            subtitle: true,
            topics: true,
            estimatedHours: true,
          },
        },
        _count: {
          select: { stages: true },
        },
      },
    })
  )
}

export function fetchCachedGoalDetail(goalId: string) {
  return getOrLoadCached(`goals:detail:${goalId}`, GOALS_TTL_MS, () =>
    prisma.goal.findUnique({
      where: { id: goalId },
      include: {
        stages: {
          orderBy: { stageNumber: 'asc' },
        },
      },
    })
  )
}

// ============================================
// LIST ALL GOALS (Edge CDN + RAM Cached)
// ============================================

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const catalogGoals = await fetchCachedGoalsCatalog()

  if (req.userId) {
    const customGoals = await prisma.goal.findMany({
      where: { createdByUserId: req.userId },
      orderBy: { createdAt: 'desc' },
      include: {
        stages: {
          orderBy: { stageNumber: 'asc' },
        },
        _count: {
          select: { stages: true },
        },
      },
    })
    res.setHeader('Cache-Control', 'private, no-cache')
    res.json(successResponse({ goals: [...customGoals, ...catalogGoals] }))
    return
  }

  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400')
  res.setHeader('CDN-Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
  res.json(successResponse({ goals: catalogGoals }))
}))

// ============================================
// GET SINGLE GOAL WITH FULL ROADMAP
// ============================================

router.get('/:goalId', asyncHandler(async (req: Request, res: Response) => {
  const { goalId } = req.params
  const isPrivatePrefix = goalId.startsWith('custom-') || goalId.startsWith('exam-')

  const [goal, stageProgress] = await Promise.all([
    isPrivatePrefix
      ? prisma.goal.findUnique({
          where: { id: goalId },
          include: { stages: { orderBy: { stageNumber: 'asc' } } },
        })
      : fetchCachedGoalDetail(goalId),
    req.userId
      ? prisma.stageProgress.findMany({
          where: { userId: req.userId, stage: { goalId } },
          select: { stageId: true, completed: true },
        })
      : Promise.resolve([]),
  ])

  if (!goal || (goal.createdByUserId && goal.createdByUserId !== req.userId)) {
    res.status(404).json({ success: false, error: 'Goal not found' })
    return
  }

  const completedIds = new Set(stageProgress.filter((p) => p.completed).map((p) => p.stageId))

  const stagesWithStatus = goal.stages.map((stage) => {
    let status = 'locked'
    if (completedIds.has(stage.id)) status = 'completed'
    else if (stage.stageNumber === 1) status = 'current'
    else status = 'upcoming'

    return {
      ...stage,
      status,
    }
  })

  if (!req.userId) {
    res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400')
  }
  res.json(successResponse({ goal: { ...goal, stages: stagesWithStatus } }))
}))

export default router
