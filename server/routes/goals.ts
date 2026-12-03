// SmartPrep Goals Routes
// List goals, get goal details

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { prisma } from '../lib/prisma.js'
import { successResponse } from '../lib/api-response.js'

const router = Router()

// ============================================
// LIST ALL GOALS
// ============================================

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const goals = await prisma.goal.findMany({
    where: { implemented: true },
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

  res.json(successResponse({ goals }))
}))

// ============================================
// GET SINGLE GOAL WITH FULL ROADMAP
// ============================================

router.get('/:goalId', asyncHandler(async (req: Request, res: Response) => {
  const { goalId } = req.params

  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    include: {
      stages: {
        orderBy: { stageNumber: 'asc' },
        include: {
          progress: {
            where: { userId: req.userId || '' },
            select: { completed: true, score: true },
          },
        },
      },
    },
  })

  if (!goal) {
    res.status(404).json({ success: false, error: 'Goal not found' })
    return
  }

  // Add status to each stage based on user progress
  const stagesWithStatus = goal.stages.map(stage => {
    const userProgress = stage.progress[0]
    let status = 'locked'
    if (userProgress?.completed) status = 'completed'
    else if (stage.stageNumber === 1) status = 'current' // First stage is current if none completed
    else status = 'upcoming'

    return {
      ...stage,
      progress: undefined,
      status,
    }
  })

  res.json(successResponse({ goal: { ...goal, stages: stagesWithStatus } }))
}))

export default router
