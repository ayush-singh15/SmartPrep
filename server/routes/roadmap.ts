// SmartPrep Roadmap Routes
// Get roadmap, select goal, complete stage, toggle topic

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { selectGoalSchema, completeStageSchema, toggleTopicSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'

const router = Router()

// ============================================
// GET ROADMAP FOR GOAL (with user progress)
// ============================================

router.get('/:goalId', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { goalId } = req.params

  // Get goal with stages
  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    include: {
      stages: {
        orderBy: { stageNumber: 'asc' },
      },
    },
  })

  if (!goal) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Goal not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Get user progress
  const progress = await prisma.progress.findUnique({
    where: { userId: req.userId },
  })

  if (!progress || progress.goalId !== goalId) {
    // Return roadmap without user-specific status
    const stages = goal.stages.map((stage, idx) => ({
      ...stage,
      status: idx === 0 ? 'current' : 'locked',
    }))
    res.json(successResponse({ goalId, stages, masteredTopics: [] }))
    return
  }

  // Get stage progress for this user
  const stageProgress = await prisma.stageProgress.findMany({
    where: {
      userId: req.userId,
      stageId: { in: goal.stages.map(s => s.id) },
    },
  })

  const completedStageIds = stageProgress.filter(sp => sp.completed).map(sp => sp.stageId)
  const masteredTopics = progress.masteredTopics || []

  // Build roadmap with status
  const stages = goal.stages.map((stage, idx) => {
    const sp = stageProgress.find(p => p.stageId === stage.id)
    let status = 'locked'

    if (completedStageIds.includes(stage.id)) {
      status = 'completed'
    } else if (!completedStageIds.includes(stage.id) && idx === completedStageIds.length) {
      status = 'current'
    } else if (idx === completedStageIds.length) {
      status = 'upcoming'
    }

    return {
      ...stage,
      status,
      completedTopicCount: stage.topics.filter(t => masteredTopics.includes(t)).length,
      topicCount: stage.topics.length,
    }
  })

  res.json(successResponse({
    goalId,
    stages,
    masteredTopics,
    currentStageId: progress.currentStageId,
    overallPercent: progress.overallPercent,
  }))
}))

// ============================================
// SELECT GOAL
// ============================================

router.post('/select-goal', validateBody(selectGoalSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { goalId } = req.body

  const goal = await prisma.goal.findUnique({ where: { id: goalId } })
  if (!goal || !goal.implemented) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Goal not found or not implemented', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Get first stage
  const firstStage = await prisma.stage.findFirst({
    where: { goalId },
    orderBy: { stageNumber: 'asc' },
  })

  // Update progress
  await prisma.progress.update({
    where: { userId: req.userId },
    data: {
      goalId,
      currentStageId: firstStage?.id,
      completedStages: [],
      overallPercent: 0,
      weeklyHours: 0,
      streak: 1,
      masteredTopics: [],
    },
  })

  // Update profile
  await prisma.profile.update({
    where: { userId: req.userId },
    data: { currentGoalId: goalId },
  })

  // Log activity
  await prisma.activity.create({
    data: {
      userId: req.userId,
      text: `Selected Career Goal: ${goal.title}`,
      time: 'Just now',
      color: 'primary',
    },
  })

  // Reset stage progress for this goal
  const goalStages = await prisma.stage.findMany({ where: { goalId }, select: { id: true } })
  await prisma.stageProgress.deleteMany({
    where: {
      userId: req.userId,
      stageId: { in: goalStages.map(s => s.id) },
    },
  })

  res.json(successResponse({
    goalId,
    currentStageId: firstStage?.id,
  }, 'Goal selected successfully'))
}))

// ============================================
// COMPLETE STAGE
// ============================================

router.post('/complete-stage', validateBody(completeStageSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { stageId } = req.body

  // Get stage info
  const stage = await prisma.stage.findUnique({ where: { id: stageId } })
  if (!stage) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Stage not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Get user progress
  const progress = await prisma.progress.findUnique({ where: { userId: req.userId } })
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Verify this is the current stage
  if (progress.currentStageId !== stageId) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Can only complete the current stage', HttpStatus.BAD_REQUEST)
    )
    return
  }

  const completedStages = [...(progress.completedStages || []), stageId]

  // Find next stage
  const allStages = await prisma.stage.findMany({
    where: { goalId: progress.goalId },
    orderBy: { stageNumber: 'asc' },
  })

  const currentIndex = allStages.findIndex(s => s.id === stageId)
  const nextStage = allStages[currentIndex + 1]
  const overallPercent = Math.round((completedStages.length / allStages.length) * 100)

  // Update stage progress
  await prisma.stageProgress.upsert({
    where: { userId_stageId: { userId: req.userId, stageId } },
    update: { completed: true, completedAt: new Date(), score: 85 },
    create: { userId: req.userId, stageId, completed: true, completedAt: new Date(), score: 85 },
  })

  // Update progress
  const updatedProgress = await prisma.progress.update({
    where: { userId: req.userId },
    data: {
      completedStages,
      currentStageId: nextStage?.id || null,
      overallPercent,
      masteredTopics: Array.from(new Set([...(progress.masteredTopics || []), ...stage.topics])),
    },
  })

  // Log activity
  await prisma.activity.create({
    data: {
      userId: req.userId,
      text: `Stage Verified: ${stage.title}`,
      time: 'Just now',
      color: 'tertiary',
    },
  })

  // Check if all stages completed
  if (!nextStage) {
    await prisma.activity.create({
      data: {
        userId: req.userId,
        text: `Completed ${progress.goalId} roadmap! 🎉`,
        time: 'Just now',
        color: 'tertiary',
      },
    })
  }

  // Build updated roadmap
  const stages = allStages.map((s, idx) => {
    let status = 'locked'
    if (completedStages.includes(s.id)) status = 'completed'
    else if (idx === completedStages.length) status = 'current'
    else if (idx === completedStages.length + 1) status = 'upcoming'

    return { ...s, status, completedTopicCount: s.topics.filter(t => updatedProgress.masteredTopics.includes(t)).length, topicCount: s.topics.length }
  })

  res.json(successResponse({
    progress: updatedProgress,
    stages,
    completedStage: stage,
  }, 'Stage completed!'))
}))

// ============================================
// TOGGLE TOPIC MASTERY
// ============================================

router.post('/toggle-topic', validateBody(toggleTopicSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { topic } = req.body

  const progress = await prisma.progress.findUnique({ where: { userId: req.userId } })
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const mastered = progress.masteredTopics || []
  const isMastered = mastered.includes(topic)
  const updatedMastered = isMastered
    ? mastered.filter(t => t !== topic)
    : [...mastered, topic]

  await prisma.progress.update({
    where: { userId: req.userId },
    data: { masteredTopics: updatedMastered },
  })

  res.json(successResponse({
    masteredTopics: updatedMastered,
    toggled: topic,
    isMastered: !isMastered,
  }))
}))

export default router
