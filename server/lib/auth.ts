// SmartPrep Authentication Utilities
// JWT tokens, password hashing, token management

import { SignJWT, jwtVerify } from 'jose'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'
import type { Request, Response } from 'express'

// ============================================
// CONFIGURATION
// ============================================

const DEV_JWT_FALLBACK = 'smartprep-dev-only-jwt-secret-min-32-chars'
const DEV_REFRESH_FALLBACK = 'smartprep-dev-only-refresh-secret-min-32-chars'

if (process.env.NODE_ENV === 'production') {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('FATAL: JWT_SECRET must be set (>= 32 chars) in production.')
  }
  if (!process.env.REFRESH_SECRET || process.env.REFRESH_SECRET.length < 32) {
    throw new Error('FATAL: REFRESH_SECRET must be set (>= 32 chars) in production.')
  }
}

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET || DEV_JWT_FALLBACK)
const REFRESH_SECRET = new TextEncoder().encode(process.env.REFRESH_SECRET || DEV_REFRESH_FALLBACK)

const ACCESS_TOKEN_EXPIRY = '15m'
const REFRESH_TOKEN_EXPIRY = '7d'
const BCRYPT_ROUNDS = 12

// ============================================
// PASSWORD UTILITIES
// ============================================

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}

// ============================================
// JWT TOKEN UTILITIES
// ============================================

export interface TokenPayload {
  userId: string
  email: string
  username: string
  role: string
}

export async function createAccessToken(payload: TokenPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setIssuer('smartprep')
    .setAudience('smartprep-client')
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .sign(JWT_SECRET)
}

export async function createRefreshToken(payload: TokenPayload): Promise<string> {
  return new SignJWT({ ...payload, type: 'refresh' })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setIssuer('smartprep')
    .setAudience('smartprep-client')
    .setExpirationTime(REFRESH_TOKEN_EXPIRY)
    .sign(REFRESH_SECRET)
}

export async function verifyAccessToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET, {
      issuer: 'smartprep',
      audience: 'smartprep-client',
    })
    return payload as unknown as TokenPayload
  } catch {
    return null
  }
}

export async function verifyRefreshToken(token: string): Promise<TokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, REFRESH_SECRET, {
      issuer: 'smartprep',
      audience: 'smartprep-client',
    })
    return payload as unknown as TokenPayload
  } catch {
    return null
  }
}

// ============================================
// COOKIE UTILITIES (for Express / Vercel)
// ============================================

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days (ms in Express)
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie('access_token', accessToken, {
    ...COOKIE_OPTIONS,
    maxAge: 1000 * 60 * 15, // 15 minutes
  })
  res.cookie('refresh_token', refreshToken, COOKIE_OPTIONS)
}

export function clearAuthCookies(res: Response) {
  res.clearCookie('access_token', { path: '/' })
  res.clearCookie('refresh_token', { path: '/' })
}

export function getAccessTokenFromCookies(req: Request): string | undefined {
  return req.cookies?.access_token
}

export function getRefreshTokenFromCookies(req: Request): string | undefined {
  return req.cookies?.refresh_token
}

// ============================================
// OWNER / ADMIN ROLE RESOLUTION (ZERO PLAINTEXT PII IN GIT)
// ============================================

const OWNER_EMAIL_SHA256 = new Set([
  '6347009328140cd30075013721260c4e36777804001e8d675f1d09e60c20fc70',
])

const OWNER_USERNAME_SHA256 = new Set([
  '9c308ee757705e6765a07ce865d03140e79b636a13737ea1560434a9008a0cdf',
  '31868c5e304c0a58e8b4b48c5ad6bad4fba584a2ced3c2e6350b35dd19972120',
])

function sha256Lower(value?: string | null): string {
  if (!value) return ''
  return crypto.createHash('sha256').update(value.trim().toLowerCase()).digest('hex')
}

function parseEnvSet(raw?: string): Set<string> {
  if (!raw) return new Set()
  return new Set(
    raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
  )
}

export function resolveEffectiveRole(identity: {
  id?: string | null
  userId?: string | null
  email?: string | null
  username?: string | null
  role?: string | null
}): string {
  const uid = String(identity.id || identity.userId || '')
  const currentRole = String(identity.role || 'STUDENT').toUpperCase()

  // Seeded public demo accounts must never be auto-elevated to ADMIN
  if (uid.startsWith('demo-')) {
    return currentRole === 'ADMIN' ? 'STUDENT' : currentRole
  }

  if (currentRole === 'ADMIN') return 'ADMIN'

  const normalizedEmail = identity.email?.trim().toLowerCase() || ''
  const normalizedUsername = identity.username?.trim().toLowerCase() || ''

  if (normalizedEmail && OWNER_EMAIL_SHA256.has(sha256Lower(normalizedEmail))) {
    return 'ADMIN'
  }
  if (normalizedUsername && OWNER_USERNAME_SHA256.has(sha256Lower(normalizedUsername))) {
    return 'ADMIN'
  }

  const extraEmails = parseEnvSet(process.env.ADMIN_EMAILS)
  if (normalizedEmail && extraEmails.has(normalizedEmail)) {
    return 'ADMIN'
  }
  const extraUsernames = parseEnvSet(process.env.ADMIN_USERNAMES)
  if (normalizedUsername && extraUsernames.has(normalizedUsername)) {
    return 'ADMIN'
  }

  return currentRole || 'STUDENT'
}

// ============================================
// TOKEN PAYLOAD HELPERS
// ============================================

export function createTokenPayload(user: {
  id: string
  email: string
  username: string
  role: string
}): TokenPayload {
  return {
    userId: user.id,
    email: user.email,
    username: user.username,
    role: resolveEffectiveRole(user),
  }
}

// ============================================
// RATE LIMITING HELPERS
// ============================================

export const AUTH_RATE_LIMITS = {
  login: { windowMs: 15 * 60 * 1000, max: 5 }, // 5 attempts per 15 min
  register: { windowMs: 60 * 60 * 1000, max: 3 }, // 3 attempts per hour
  refresh: { windowMs: 60 * 1000, max: 10 }, // 10 refreshes per minute
  passwordReset: { windowMs: 60 * 60 * 1000, max: 2 }, // 2 per hour
}
