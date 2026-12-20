// SmartPrep Vercel Serverless API Entry Point
// Handles all /api/* routes on Vercel

import type { VercelRequest, VercelResponse } from '@vercel/node'
import express, { Request, Response, NextFunction } from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import cookieParser from 'cookie-parser'

import { errorHandler, notFoundHandler } from '../server/middleware/error-handler.js'
import { authMiddleware, optionalAuthMiddleware } from '../server/middleware/auth.js'
import { validateBody } from '../server/middleware/validation.js'
import { telemetryMiddleware } from '../server/lib/telemetry.js'

// Import route handlers
import crypto from 'crypto'
import authRoutes from '../server/routes/auth.js'
import bootstrapRoutes from '../server/routes/bootstrap.js'
import pulseRoutes from '../server/routes/pulse.js'
import profileRoutes from '../server/routes/profile.js'
import goalRoutes from '../server/routes/goals.js'
import customGoalRoutes from '../server/routes/custom-goals.js'
import roadmapRoutes from '../server/routes/roadmap.js'
import progressRoutes from '../server/routes/progress.js'
import practiceRoutes from '../server/routes/practice.js'
import aiRoutes from '../server/routes/ai.js'
import diagnosticRoutes from '../server/routes/diagnostic.js'
import codeRoutes from '../server/routes/code.js'
import systemRoutes from '../server/routes/system.js'

// ============================================
// EXPRESS APP SETUP
// ============================================

const app = express()

// Trust proxy for Vercel
app.set('trust proxy', 1)

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false, // We'll configure CSP via vercel.json
  crossOriginEmbedderPolicy: false,
}))

// CORS configuration
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'https://smartprep.vercel.app',
  'https://smartprep-jet.vercel.app',
  'https://ayush-singh15.github.io',
  process.env.FRONTEND_URL,
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
].filter(Boolean)

const SMARTPREP_VERCEL_PREVIEW_RE = /^https:\/\/smartprep(?:-[a-z0-9-]+)?\.vercel\.app$/i

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, CLI health checks)
    if (!origin) return callback(null, true)
    if (allowedOrigins.includes(origin) || SMARTPREP_VERCEL_PREVIEW_RE.test(origin)) {
      return callback(null, true)
    }
    callback(new Error('Not allowed by CORS'))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
}))

// Body parsing (bounded to prevent memory DoS on public routes)
app.use(express.json({ limit: '512kb' }))
app.use(express.urlencoded({ extended: true, limit: '512kb' }))
app.use(cookieParser())
app.use(telemetryMiddleware)

// Global rate limiting (per-user token hash when authenticated, high shared-NAT IP ceiling for public traffic)
function extractAuthToken(req: Request): string | undefined {
  const header = req.headers.authorization
  if (header?.startsWith('Bearer ')) return header.slice(7)
  return req.cookies?.access_token
}

const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req: Request) => (extractAuthToken(req) ? 1200 : 5000),
  keyGenerator: (req: Request) => {
    const token = extractAuthToken(req)
    if (token) {
      return `u:${crypto.createHash('sha256').update(token).digest('hex').slice(0, 20)}`
    }
    return `ip:${req.ip || 'unknown'}`
  },
  skip: (req: Request) => req.method === 'GET' && (req.path === '/api/health' || req.path === '/api/goals'),
  message: { success: false, error: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { xForwardedForHeader: false, default: false },
})
app.use(globalLimiter)

// Stricter rate limiting ONLY for credential-guessing auth endpoints (not /me or /refresh)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 attempts per window per IP
  skip: (req: Request) =>
    req.method === 'GET' || req.path === '/refresh' || req.path === '/logout' || req.path === '/me',
  message: { success: false, error: 'RATE_LIMITED', message: 'Too many login attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
})

// ============================================
// HEALTH CHECK (Edge-cached for instant probes & 1,000+ user bursts)
// ============================================

app.get('/api/health', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=5, s-maxage=15, stale-while-revalidate=60')
  res.setHeader('CDN-Cache-Control', 'public, s-maxage=15, stale-while-revalidate=60')
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'SmartPrep API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    },
  })
})

// ============================================
// PUBLIC ROUTES (no auth required)
// ============================================

app.use('/api/auth', authLimiter, authRoutes)
app.use('/api/pulse', pulseRoutes)

// ============================================
// PROTECTED ROUTES (auth required)
// ============================================

app.use('/api/bootstrap', authMiddleware, bootstrapRoutes)
app.use('/api/profile', authMiddleware, profileRoutes)
app.use('/api/goals', optionalAuthMiddleware, goalRoutes)
app.use('/api/custom-goals', authMiddleware, customGoalRoutes)
app.use('/api/roadmap', authMiddleware, roadmapRoutes)
app.use('/api/progress', authMiddleware, progressRoutes)
app.use('/api/practice', authMiddleware, practiceRoutes)
app.use('/api/ai', authMiddleware, aiRoutes)
app.use('/api/diagnostic', authMiddleware, diagnosticRoutes)
app.use('/api/code', authMiddleware, codeRoutes)

// ============================================
// ADMIN / SYSTEM ROUTES
// ============================================

app.use('/api/system', authMiddleware, systemRoutes)

// ============================================
// API DOCUMENTATION
// ============================================

app.get('/api', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      service: 'SmartPrep Career Telemetry Engine',
      version: '1.0.0',
      status: 'online',
      description: 'B.Tech CSE Autonomous Career Progression & Telemetry REST API',
      timestamp: new Date().toISOString(),
      endpoints: [
        { method: 'GET', path: '/api/health', desc: 'System health & uptime check' },
        { method: 'POST', path: '/api/auth/login', desc: 'Student sign-in with email/username + password' },
        { method: 'POST', path: '/api/auth/register', desc: 'New student enrollment' },
        { method: 'POST', path: '/api/auth/refresh', desc: 'Refresh access token' },
        { method: 'POST', path: '/api/auth/logout', desc: 'Sign out and revoke tokens' },
        { method: 'GET', path: '/api/profile', desc: 'Fetch student profile data' },
        { method: 'PUT', path: '/api/profile', desc: 'Update student profile fields' },
        { method: 'GET', path: '/api/goals', desc: 'List all available career tracks' },
        { method: 'GET', path: '/api/roadmap/:goalId', desc: 'Fetch roadmap stages with prerequisite status' },
        { method: 'POST', path: '/api/roadmap/select-goal', desc: 'Select active career goal track' },
        { method: 'POST', path: '/api/roadmap/complete-stage', desc: 'Verify stage completion and compute next stage' },
        { method: 'POST', path: '/api/roadmap/toggle-topic', desc: 'Toggle individual topic checklist mastery' },
        { method: 'GET', path: '/api/progress', desc: 'Fetch progress telemetry, weekly hours, streak' },
        { method: 'POST', path: '/api/progress/session', desc: 'Log completed study session minutes' },
        { method: 'POST', path: '/api/practice', desc: 'Add practice question to queue' },
        { method: 'GET', path: '/api/practice', desc: 'List practice questions' },
        { method: 'POST', path: '/api/practice/toggle', desc: 'Toggle practice question status' },
        { method: 'POST', path: '/api/practice/solve', desc: 'Mark question as solved with explanation' },
        { method: 'POST', path: '/api/practice/review', desc: 'Review solution with code runner' },
        { method: 'DELETE', path: '/api/practice/:id', desc: 'Remove practice question' },
        { method: 'POST', path: '/api/ai/kernel', desc: 'State-aware AI assistant prompt evaluation' },
        { method: 'GET', path: '/api/diagnostic/quiz', desc: 'Fetch diagnostic telemetry questions' },
        { method: 'POST', path: '/api/diagnostic/submit', desc: 'Submit quiz answers and generate roadmap patch' },
        { method: 'POST', path: '/api/code/run', desc: 'Execute code with test cases (Judge0)' },
      ],
    },
  })
})

// ============================================
// ERROR HANDLING
// ============================================

app.use(notFoundHandler)
app.use(errorHandler)

// ============================================
// VERCEL HANDLER EXPORT
// ============================================

export default async function handler(req: VercelRequest, res: VercelResponse) {
  return app(req, res)
}
