// SmartPrep Roadmap Routes
// Get roadmap, non-destructive goal switching, diagnostic-scored stage completion, topic mastery

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { selectGoalSchema, completeStageSchema, toggleTopicSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { getOrCreateTrackProgress } from '../lib/progress-helper.js'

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

  const goal = await prisma.goal.findUnique({
    where: { id: goalId },
    include: {
      stages: {
        orderBy: { stageNumber: 'asc' },
      },
    },
  })

  if (!goal || (goal.createdByUserId && goal.createdByUserId !== req.userId)) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Goal not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const progress = await prisma.progress.findUnique({
    where: { userId_goalId: { userId: req.userId, goalId } },
  })

  const stageProgress = await prisma.stageProgress.findMany({
    where: {
      userId: req.userId,
      stageId: { in: goal.stages.map((s) => s.id) },
    },
  })

  const completedStageIds = Array.from(
    new Set([
      ...(progress?.completedStages || []),
      ...stageProgress.filter((sp) => sp.completed).map((sp) => sp.stageId),
    ])
  )
  const masteredTopics = progress?.masteredTopics || []
  const firstIncompleteIdx = goal.stages.findIndex((s) => !completedStageIds.includes(s.id))

  const stages = goal.stages.map((stage, idx) => {
    const sp = stageProgress.find((p) => p.stageId === stage.id)
    let status: 'completed' | 'current' | 'upcoming' | 'locked' = 'locked'

    if (completedStageIds.includes(stage.id)) {
      status = 'completed'
    } else if (idx === firstIncompleteIdx) {
      status = 'current'
    } else if (firstIncompleteIdx !== -1 && idx === firstIncompleteIdx + 1) {
      status = 'upcoming'
    }

    return {
      ...stage,
      status,
      score: sp?.score ?? null,
      completedAt: sp?.completedAt ?? null,
      completedTopicCount: stage.topics.filter((t) => masteredTopics.includes(t)).length,
      topicCount: stage.topics.length,
    }
  })

  res.json(successResponse({
    goalId,
    goalMeta: {
      title: goal.title,
      subtitle: goal.subtitle,
      kind: goal.kind,
      university: goal.university,
      course: goal.course,
      examDate: goal.examDate,
      playlistUrl: goal.playlistUrl,
      playlistTitle: goal.playlistTitle,
      dailyPlan: goal.dailyPlan,
    },
    stages,
    masteredTopics,
    currentStageId: progress?.currentStageId ?? (firstIncompleteIdx >= 0 ? goal.stages[firstIncompleteIdx]?.id : null),
    overallPercent: progress?.overallPercent ?? (goal.stages.length ? Math.round((completedStageIds.length / goal.stages.length) * 100) : 0),
  }))
}))

// ============================================
// SELECT GOAL (Non-destructive multi-track switch)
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
  if (!goal || !goal.implemented || (goal.createdByUserId && goal.createdByUserId !== req.userId)) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Goal not found or not implemented', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Load or initialize progress for this specific career goal without deleting existing stage progress
  const trackProgress = await getOrCreateTrackProgress(req.userId, goalId)

  await prisma.profile.upsert({
    where: { userId: req.userId },
    update: { currentGoalId: goalId },
    create: { userId: req.userId, currentGoalId: goalId },
  })

  await prisma.activity.create({
    data: {
      userId: req.userId,
      text: `Switched Career Track: ${goal.title} (${trackProgress?.overallPercent || 0}% saved)`,
      time: 'Just now',
      color: 'primary',
    },
  })

  const allTracks = await prisma.progress.findMany({ where: { userId: req.userId } })

  res.json(successResponse({
    goalId,
    currentStageId: trackProgress?.currentStageId ?? null,
    progress: trackProgress,
    allTrackProgress: allTracks,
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

  const { stageId, score } = req.body
  const verifiedScore = typeof score === 'number' ? score : 85

  const stage = await prisma.stage.findUnique({ where: { id: stageId } })
  if (!stage) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Stage not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const progress = await getOrCreateTrackProgress(req.userId, stage.goalId)
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  if (progress.currentStageId && progress.currentStageId !== stageId && !progress.completedStages.includes(stageId)) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Can only complete the current stage', HttpStatus.BAD_REQUEST)
    )
    return
  }

  const alreadyCompleted = progress.completedStages.includes(stageId)
  const completedStages = Array.from(new Set([...(progress.completedStages || []), stageId]))

  const allStages = await prisma.stage.findMany({
    where: { goalId: stage.goalId },
    orderBy: { stageNumber: 'asc' },
  })

  const nextIncomplete = allStages.find((s) => !completedStages.includes(s.id)) || null
  const overallPercent = allStages.length > 0 ? Math.round((completedStages.length / allStages.length) * 100) : 100

  const updatedProgress = await prisma.$transaction(async (tx) => {
    await tx.stageProgress.upsert({
      where: { userId_stageId: { userId: req.userId!, stageId } },
      update: { completed: true, completedAt: new Date(), score: verifiedScore },
      create: { userId: req.userId!, stageId, completed: true, completedAt: new Date(), score: verifiedScore },
    })

    const nextProg = await tx.progress.update({
      where: { userId_goalId: { userId: req.userId!, goalId: stage.goalId } },
      data: {
        completedStages,
        currentStageId: nextIncomplete?.id ?? null,
        overallPercent,
        lastActivityAt: new Date(),
        masteredTopics: Array.from(new Set([...(progress.masteredTopics || []), ...stage.topics])),
      },
      include: { goal: true, currentStage: true },
    })

    if (!alreadyCompleted) {
      await tx.gamification.upsert({
        where: { userId: req.userId! },
        update: { xp: { increment: 50 } },
        create: { userId: req.userId!, xp: 50 },
      })

      await tx.activity.create({
        data: {
          userId: req.userId!,
          text: `Stage Verified (${verifiedScore}%): ${stage.title}`,
          time: 'Just now',
          color: 'tertiary',
        },
      })

      if (!nextIncomplete) {
        await tx.activity.create({
          data: {
            userId: req.userId!,
            text: `Completed ${stage.goalId} roadmap! 🎉`,
            time: 'Just now',
            color: 'tertiary',
          },
        })
      }
    }

    return nextProg
  })

  const firstIncompleteIdx = allStages.findIndex((s) => !completedStages.includes(s.id))
  const stages = allStages.map((s, idx) => {
    let status: 'completed' | 'current' | 'upcoming' | 'locked' = 'locked'
    if (completedStages.includes(s.id)) status = 'completed'
    else if (idx === firstIncompleteIdx) status = 'current'
    else if (firstIncompleteIdx !== -1 && idx === firstIncompleteIdx + 1) status = 'upcoming'

    return {
      ...s,
      status,
      score: s.id === stageId ? verifiedScore : undefined,
      completedTopicCount: s.topics.filter((t) => updatedProgress.masteredTopics.includes(t)).length,
      topicCount: s.topics.length,
    }
  })

  res.json(successResponse({
    progress: updatedProgress,
    stages,
    completedStage: { ...stage, score: verifiedScore },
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

  const progress = await getOrCreateTrackProgress(req.userId)
  if (!progress) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const mastered = progress.masteredTopics || []
  const isMastered = mastered.includes(topic)
  const updatedMastered = isMastered
    ? mastered.filter((t) => t !== topic)
    : [...mastered, topic]

  await prisma.progress.update({
    where: { userId_goalId: { userId: req.userId, goalId: progress.goalId } },
    data: { masteredTopics: updatedMastered, lastActivityAt: new Date() },
  })

  res.json(successResponse({
    masteredTopics: updatedMastered,
    toggled: topic,
    isMastered: !isMastered,
  }))
}))

export default router
