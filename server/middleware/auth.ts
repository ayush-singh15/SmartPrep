// SmartPrep Authentication Middleware
// For Express.js / Vercel serverless functions

import { Request, Response, NextFunction } from 'express'
import { verifyAccessToken, verifyRefreshToken, resolveEffectiveRole, TokenPayload } from '../lib/auth.js'
import { prisma } from '../lib/prisma.js'
import { createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload
      userId?: string
    }
  }
}

// ============================================
// ACCESS TOKEN VERIFICATION
// ============================================

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get token from Authorization header or cookie
    const authHeader = req.headers.authorization
    const cookieToken = req.cookies?.access_token

    const token = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : cookieToken

    if (!token) {
      res.status(HttpStatus.UNAUTHORIZED).json(
        createErrorResponse(ErrorCodes.TOKEN_INVALID, 'Authentication required', HttpStatus.UNAUTHORIZED)
      )
      return
    }

    const payload = await verifyAccessToken(token)
    if (!payload) {
      res.status(HttpStatus.UNAUTHORIZED).json(
        createErrorResponse(ErrorCodes.TOKEN_EXPIRED, 'Token expired or invalid', HttpStatus.UNAUTHORIZED)
      )
      return
    }

    // Attach user to request (normalizing owner role even for pre-existing JWTs)
    req.user = { ...payload, role: resolveEffectiveRole(payload) }
    req.userId = payload.userId
    next()
  } catch (error) {
    console.error('Auth middleware error:', error)
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
      createErrorResponse(ErrorCodes.INTERNAL_ERROR, 'Authentication failed', HttpStatus.INTERNAL_SERVER_ERROR)
    )
  }
}

// ============================================
// OPTIONAL AUTH (doesn't fail if no token)
// ============================================

export async function optionalAuthMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization
    const cookieToken = req.cookies?.access_token

    const token = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7)
      : cookieToken

    if (token) {
      const payload = await verifyAccessToken(token)
      if (payload) {
        req.user = payload
        req.userId = payload.userId
      }
    }
    next()
  } catch {
    // Silently continue without auth
    next()
  }
}

// ============================================
// ROLE-BASED ACCESS CONTROL
// ============================================

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(HttpStatus.UNAUTHORIZED).json(
        createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
      )
      return
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(HttpStatus.FORBIDDEN).json(
        createErrorResponse(ErrorCodes.INSUFFICIENT_ROLE, 'Insufficient permissions', HttpStatus.FORBIDDEN)
      )
      return
    }

    next()
  }
}

// ============================================
// RESOURCE OWNERSHIP CHECK
// ============================================

export function requireOwnership(getResourceUserId: (req: Request) => Promise<string | null>) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      res.status(HttpStatus.UNAUTHORIZED).json(
        createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
      )
      return
    }

    // Admins can access everything
    if (req.user.role === 'ADMIN') {
      next()
      return
    }

    const resourceUserId = await getResourceUserId(req)
    if (!resourceUserId) {
      res.status(HttpStatus.NOT_FOUND).json(
        createErrorResponse(ErrorCodes.NOT_FOUND, 'Resource not found', HttpStatus.NOT_FOUND)
      )
      return
    }

    if (resourceUserId !== req.user.userId) {
      res.status(HttpStatus.FORBIDDEN).json(
        createErrorResponse(ErrorCodes.FORBIDDEN, 'Access denied', HttpStatus.FORBIDDEN)
      )
      return
    }

    next()
  }
}

// ============================================
// REFRESH TOKEN MIDDLEWARE
// ============================================

export async function refreshTokenMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const refreshToken = req.cookies?.refresh_token || req.body?.refreshToken

    if (!refreshToken) {
      res.status(HttpStatus.UNAUTHORIZED).json(
        createErrorResponse(ErrorCodes.REFRESH_TOKEN_EXPIRED, 'Refresh token required', HttpStatus.UNAUTHORIZED)
      )
      return
    }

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

    req.user = payload
    req.userId = payload.userId
    next()
  } catch (error) {
    console.error('Refresh token middleware error:', error)
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
      createErrorResponse(ErrorCodes.INTERNAL_ERROR, 'Token validation failed', HttpStatus.INTERNAL_SERVER_ERROR)
    )
  }
}

// ============================================
// RATE LIMITING BY USER
// ============================================

const userRateLimits = new Map<string, { count: number; resetAt: number }>()

export function userRateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const userId = req.userId || req.ip || 'anonymous'
    const now = Date.now()
    const key = `${userId}:${req.path}`

    const record = userRateLimits.get(key)
    if (!record || record.resetAt < now) {
      userRateLimits.set(key, { count: 1, resetAt: now + windowMs })
      next()
      return
    }

    if (record.count >= maxRequests) {
      res.status(HttpStatus.TOO_MANY_REQUESTS).json(
        createErrorResponse(
          ErrorCodes.RATE_LIMITED,
          'Too many requests',
          HttpStatus.TOO_MANY_REQUESTS,
          { retryAfter: Math.ceil((record.resetAt - now) / 1000) }
        )
      )
      return
    }

    record.count++
    next()
  }
}

// Cleanup old entries periodically without keeping test/serverless event loops alive
const cleanupTimer = setInterval(() => {
  const now = Date.now()
  for (const [key, record] of userRateLimits.entries()) {
    if (record.resetAt < now) {
      userRateLimits.delete(key)
    }
  }
}, 60 * 1000)
cleanupTimer.unref?.()
