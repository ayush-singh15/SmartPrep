// SmartPrep Authentication Routes
// Login, register, logout, token refresh, password reset

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { hashPassword, verifyPassword, createAccessToken, createRefreshToken, verifyRefreshToken, createTokenPayload, setAuthCookies, clearAuthCookies } from '../lib/auth.js'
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
      progress: true,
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

  // Return user data (without password)
  const { passwordHash: _, ...userData } = user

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

  // Create user with profile, progress, gamification
  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      username: username.toLowerCase(),
      email: email.toLowerCase(),
      passwordHash,
      role: 'STUDENT',
      emailVerified: false, // In production, send verification email
      profile: {
        create: {
          degree: 'Student',
          branch: 'Computer Science',
          year: 'Active Learner',
          semester: 'Current',
          dailyStudyHours: dailyStudyHours || 2,
          currentGoalId: goalId || 'backend-developer',
        },
      },
      progress: {
        create: {
          goalId: goalId || 'backend-developer',
          currentStageId: (await prisma.stage.findFirst({
            where: { goalId: goalId || 'backend-developer' },
            orderBy: { stageNumber: 'asc' },
          }))?.id || '',
          weeklyTarget: 8,
        },
      },
      gamification: {
        create: {},
      },
    },
    include: {
      profile: true,
      progress: true,
      gamification: true,
    },
  })

  // Create initial activity
  await prisma.activity.create({
    data: {
      userId: user.id,
      text: 'Account created — welcome to SmartPrep!',
      time: 'Just now',
      color: 'primary',
    },
  })

  // Create tokens
  const payload = createTokenPayload(user)
  const accessToken = await createAccessToken(payload)
  const refreshToken = await createRefreshToken(payload)

  // Store refresh token
  await prisma.refreshToken.create({
    data: {
      token: refreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  })

  // Set cookies
  setAuthCookies(res, accessToken, refreshToken)

  const { passwordHash: _, ...userData } = user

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
    include: { profile: true, progress: true, gamification: true },
  })

  if (!user) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.INVALID_CREDENTIALS, 'User not found', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Create new tokens (rotate refresh token)
  const newPayload = createTokenPayload(user)
  const accessToken = await createAccessToken(newPayload)
  const newRefreshToken = await createRefreshToken(newPayload)

  // Revoke old refresh token
  await prisma.refreshToken.update({
    where: { token: refreshToken },
    data: { revoked: true },
  })

  // Store new refresh token
  await prisma.refreshToken.create({
    data: {
      token: newRefreshToken,
      userId: user.id,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  })

  // Set new cookies
  setAuthCookies(res, accessToken, newRefreshToken)

  const { passwordHash: _, ...userData } = user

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

  const { verifyAccessToken } = await import('../lib/auth')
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
      progress: true,
      gamification: true,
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

router.post('/change-password', validateBody(changePasswordSchema), asyncHandler(async (req: Request, res: Response) => {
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
