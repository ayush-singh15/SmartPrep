// SmartPrep Authentication Routes
// Login, register, logout, token refresh, password reset

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { authMiddleware } from '../middleware/auth.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { formatUserWithActiveProgress, getOrCreateTrackProgress } from '../lib/progress-helper.js'
import { hashPassword, verifyPassword, createAccessToken, createRefreshToken, verifyAccessToken, verifyRefreshToken, createTokenPayload, setAuthCookies, clearAuthCookies } from '../lib/auth.js'
import { loginSchema, registerSchema, refreshTokenSchema, forgotPasswordSchema, resetPasswordSchema, changePasswordSchema } from '../lib/validators.js'
import { successResponse, errorResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import crypto from 'crypto'

const router = Router()

// ============================================
// LOGIN
// ============================================

router.post('/login', validateBody(loginSchema), asyncHandler(async (req: Request, res: Response) => {
  const { identifier, password, remember } = req.body

  // Find user by email or username
  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: identifier.toLowerCase() },
        { username: identifier.toLowerCase() },
      ],
    },
    include: {
      profile: true,
      progresses: {
        include: { goal: true, currentStage: true },
        orderBy: { updatedAt: 'desc' },
      },
      gamification: true,
    },
  })

  if (!user) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.INVALID_CREDENTIALS, 'Invalid credentials', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Verify password
  const isValid = await verifyPassword(password, user.passwordHash)
  if (!isValid) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.INVALID_CREDENTIALS, 'Invalid credentials', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Update last login
  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  })

  // Create tokens
  const payload = createTokenPayload(user)
  const accessToken = await createAccessToken(payload)
  const refreshToken = await createRefreshToken(payload)

  // Store refresh token in DB
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt,
    },
  })

  // Set cookies
  setAuthCookies(res, accessToken, refreshToken)

  if (!user.progresses || user.progresses.length === 0) {
    const seededProgress = await getOrCreateTrackProgress(user.id, user.profile?.currentGoalId)
    if (seededProgress) user.progresses = [seededProgress as any]
  }

  // Return user data (without password) with backward-compatible active progress
  const userData = formatUserWithActiveProgress(user)

  res.json(successResponse({
    user: userData,
    accessToken,
    refreshToken: remember ? refreshToken : undefined, // Only send refresh token in body if remember=true
  }, 'Login successful'))
}))

// ============================================
// REGISTER
// ============================================

router.post('/register', validateBody(registerSchema), asyncHandler(async (req: Request, res: Response) => {
  const { name, username, email, password, goalId, dailyStudyHours } = req.body

  // Check if user exists
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email: email.toLowerCase() },
        { username: username.toLowerCase() },
      ],
    },
  })

  if (existingUser) {
    if (existingUser.email === email.toLowerCase()) {
      res.status(HttpStatus.CONFLICT).json(
        createErrorResponse(ErrorCodes.ALREADY_EXISTS, 'Email already registered', HttpStatus.CONFLICT)
      )
      return
    }
    res.status(HttpStatus.CONFLICT).json(
      createErrorResponse(ErrorCodes.ALREADY_EXISTS, 'Username already taken', HttpStatus.CONFLICT)
    )
    return
  }

  // Verify goal exists
  const goal = await prisma.goal.findUnique({ where: { id: goalId || 'backend-developer' } })
  if (!goal) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Invalid goal selected', HttpStatus.BAD_REQUEST)
    )
    return
  }

  // Hash password
  const passwordHash = await hashPassword(password)
  const targetGoalId = goalId || 'backend-developer'
  const firstStage = await prisma.stage.findFirst({
    where: { goalId: targetGoalId },
    orderBy: { stageNumber: 'asc' },
  })

  // Create user, initial activity, and refresh token atomically
  const { user, accessToken, refreshToken } = await prisma.$transaction(async (tx) => {
    const createdUser = await tx.user.create({
      data: {
        name: name.trim(),
        username: username.toLowerCase(),
        email: email.toLowerCase(),
        passwordHash,
        role: 'STUDENT',
        emailVerified: false,
        profile: {
          create: {
            degree: 'Student',
            branch: 'Computer Science',
            year: 'Active Learner',
            semester: 'Current',
            dailyStudyHours: dailyStudyHours || 2,
            currentGoalId: targetGoalId,
          },
        },
        progresses: {
          create: {
            goalId: targetGoalId,
            currentStageId: firstStage?.id ?? null,
            weeklyTarget: Math.max(4, (dailyStudyHours || 2) * 5),
          },
        },
        gamification: {
          create: {},
        },
      },
      include: {
        profile: true,
        progresses: { include: { goal: true, currentStage: true } },
        gamification: true,
      },
    })

    await tx.activity.create({
      data: {
        userId: createdUser.id,
        text: 'Account created — welcome to SmartPrep!',
        time: 'Just now',
        color: 'primary',
      },
    })

    const tokenPayload = createTokenPayload(createdUser)
    const nextAccess = await createAccessToken(tokenPayload)
    const nextRefresh = await createRefreshToken(tokenPayload)

    await tx.refreshToken.create({
      data: {
        token: nextRefresh,
        userId: createdUser.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    })

    return { user: createdUser, accessToken: nextAccess, refreshToken: nextRefresh }
  })

  // Set cookies
  setAuthCookies(res, accessToken, refreshToken)

  const userData = formatUserWithActiveProgress(user)

  res.status(HttpStatus.CREATED).json(successResponse({
    user: userData,
    accessToken,
    refreshToken,
  }, 'Account created successfully'))
}))

// ============================================
// LOGOUT
// ============================================

router.post('/logout', asyncHandler(async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refresh_token || req.body?.refreshToken

  if (refreshToken) {
    // Revoke refresh token in DB
    await prisma.refreshToken.updateMany({
      where: { token: refreshToken },
      data: { revoked: true },
    })
  }

  clearAuthCookies(res)

  res.json(successResponse(null, 'Logged out successfully'))
}))

// ============================================
// REFRESH TOKEN
// ============================================

router.post('/refresh', validateBody(refreshTokenSchema), asyncHandler(async (req: Request, res: Response) => {
  const refreshToken = req.cookies?.refresh_token || req.body?.refreshToken

  if (!refreshToken) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.REFRESH_TOKEN_EXPIRED, 'Refresh token required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Verify refresh token
  const payload = await verifyRefreshToken(refreshToken)
  if (!payload) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.REFRESH_TOKEN_EXPIRED, 'Refresh token expired or invalid', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Check if token exists in DB and not revoked
  const storedToken = await prisma.refreshToken.findUnique({
    where: { token: refreshToken },
  })

  if (!storedToken || storedToken.revoked || storedToken.expiresAt < new Date()) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.REFRESH_TOKEN_REVOKED, 'Refresh token revoked', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Get fresh user data
  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: {
      profile: true,
      progresses: { include: { goal: true, currentStage: true }, orderBy: { updatedAt: 'desc' } },
      gamification: true,
    },
  })

  if (!user) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.INVALID_CREDENTIALS, 'User not found', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Create new tokens and atomically rotate refresh token (prevents TOCTOU replay)
  const newPayload = createTokenPayload(user)
  const accessToken = await createAccessToken(newPayload)
  const newRefreshToken = await createRefreshToken(newPayload)

  const rotated = await prisma.$transaction(async (tx) => {
    const revoked = await tx.refreshToken.updateMany({
      where: {
        token: refreshToken,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
      data: { revoked: true },
    })
    if (revoked.count === 0) return false

    await tx.refreshToken.create({
      data: {
        token: newRefreshToken,
        userId: user.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    })
    return true
  })

  if (!rotated) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.REFRESH_TOKEN_REVOKED, 'Refresh token already rotated or revoked', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Set new cookies
  setAuthCookies(res, accessToken, newRefreshToken)

  const userData = formatUserWithActiveProgress(user)

  res.json(successResponse({
    user: userData,
    accessToken,
  }, 'Token refreshed'))
}))

// ============================================
// GET CURRENT USER (me)
// ============================================

router.get('/me', asyncHandler(async (req: Request, res: Response) => {
  const accessToken = req.cookies?.access_token || req.headers.authorization?.replace('Bearer ', '')

  if (!accessToken) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.TOKEN_INVALID, 'Not authenticated', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const payload = await verifyAccessToken(accessToken)
  if (!payload) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.TOKEN_EXPIRED, 'Token expired', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: {
      profile: true,
      progresses: { include: { goal: true, currentStage: true }, orderBy: { updatedAt: 'desc' } },
      gamification: true,
    },
  })

  if (!user) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  res.json(successResponse({ user: formatUserWithActiveProgress(user) }))
}))

// ============================================
// FORGOT PASSWORD
// ============================================

router.post('/forgot-password', validateBody(forgotPasswordSchema), asyncHandler(async (req: Request, res: Response) => {
  const { email } = req.body

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase() },
  })

  // Always return success to prevent email enumeration
  if (!user) {
    res.json(successResponse(null, 'If an account exists, a reset link will be sent'))
    return
  }

  // In production: generate reset token, send email via Resend/SendGrid
  // For now, just log it
  console.log(`[PASSWORD RESET] User: ${user.email}, would send reset email`)

  // Create audit log
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: 'PASSWORD_RESET_REQUESTED',
      entity: 'User',
      entityId: user.id,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    },
  })

  res.json(successResponse(null, 'If an account exists, a reset link will be sent'))
}))

// ============================================
// RESET PASSWORD
// ============================================

router.post('/reset-password', validateBody(resetPasswordSchema), asyncHandler(async (req: Request, res: Response) => {
  const { token, password } = req.body

  // In production: verify token from database/email
  // For now, this is a placeholder
  res.status(HttpStatus.NOT_IMPLEMENTED).json(
    createErrorResponse(ErrorCodes.INTERNAL_ERROR, 'Password reset not fully implemented yet', HttpStatus.NOT_IMPLEMENTED)
  )
}))

// ============================================
// CHANGE PASSWORD (authenticated)
// ============================================

router.post('/change-password', authMiddleware, validateBody(changePasswordSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { currentPassword, newPassword } = req.body

  const user = await prisma.user.findUnique({ where: { id: req.userId } })
  if (!user) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'User not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const isValid = await verifyPassword(currentPassword, user.passwordHash)
  if (!isValid) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.INVALID_CREDENTIALS, 'Current password is incorrect', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const newPasswordHash = await hashPassword(newPassword)
  await prisma.user.update({
    where: { id: req.userId },
    data: { passwordHash: newPasswordHash },
  })

  // Revoke all refresh tokens (force re-login on other devices)
  await prisma.refreshToken.updateMany({
    where: { userId: req.userId },
    data: { revoked: true },
  })

  clearAuthCookies(res)

  res.json(successResponse(null, 'Password changed. Please log in again.'))
}))

export default router
