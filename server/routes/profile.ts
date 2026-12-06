// SmartPrep Profile Routes
// Get and update user profile

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { updateProfileSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'

const router = Router()

// ============================================
// GET PROFILE
// ============================================

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    include: {
      profile: true,
      progress: {
        include: {
          goal: true,
          currentStage: true,
        },
      },
      gamification: true,
      _count: {
        select: {
          sessions: true,
          practiceItems: true,
          activities: true,
        },
      },
    },
  })

  if (!user) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const { passwordHash: _, ...userData } = user
  res.json(successResponse({ user: userData }))
}))

// ============================================
// UPDATE PROFILE
// ============================================

router.put('/', validateBody(updateProfileSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const updates = req.body
  const { currentGoalId, name, ...profileUpdates } = updates

  if (typeof name === 'string' && name.trim()) {
    await prisma.user.update({
      where: { id: req.userId },
      data: { name: name.trim() },
    })
  }

  const existingProfile = await prisma.profile.findUnique({ where: { userId: req.userId } })

  // Update profile
  const profile = await prisma.profile.upsert({
    where: { userId: req.userId },
    update: profileUpdates,
    create: {
      userId: req.userId,
      ...profileUpdates,
    },
  })

  // If goal changed, update progress
  if (currentGoalId && currentGoalId !== existingProfile?.currentGoalId) {
    const goal = await prisma.goal.findUnique({ where: { id: currentGoalId } })
    if (!goal) {
      res.status(HttpStatus.BAD_REQUEST).json(
        createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Invalid goal', HttpStatus.BAD_REQUEST)
      )
      return
    }

    // Get first stage of new goal
    const firstStage = await prisma.stage.findFirst({
      where: { goalId: currentGoalId },
      orderBy: { stageNumber: 'asc' },
    })

    await prisma.progress.update({
      where: { userId: req.userId },
      data: {
        goalId: currentGoalId,
        currentStageId: firstStage?.id,
        completedStages: [],
        overallPercent: 0,
        weeklyHours: 0,
        streak: 0,
        masteredTopics: [],
      },
    })

    // Update profile goal
    await prisma.profile.update({
      where: { userId: req.userId },
      data: { currentGoalId },
    })

    // Log activity
    await prisma.activity.create({
      data: {
        userId: req.userId,
        text: `Selected new goal: ${goal.title}`,
        time: 'Just now',
        color: 'primary',
      },
    })
  }

  res.json(successResponse({ profile }, 'Profile updated successfully'))
}))

// ============================================
// UPLOAD AVATAR (placeholder)
// ============================================

router.post('/avatar', asyncHandler(async (req: Request, res: Response) => {
  // In production: handle file upload to S3/Vercel Blob
  // For now, return placeholder
  res.status(HttpStatus.NOT_IMPLEMENTED).json(
    createErrorResponse(ErrorCodes.INTERNAL_ERROR, 'Avatar upload not implemented yet', HttpStatus.NOT_IMPLEMENTED)
  )
}))

// ============================================
// DELETE ACCOUNT
// ============================================

router.delete('/', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // In production: add confirmation, grace period, data export
  await prisma.user.delete({ where: { id: req.userId } })

  res.json(successResponse(null, 'Account deleted'))
}))

export default router
