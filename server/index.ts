// SmartPrep Express Server Entry Point
// Local development server (not used on Vercel)

import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import { createServer } from 'http'

import { errorHandler, notFoundHandler } from './middleware/error-handler.js'
import { authMiddleware } from './middleware/auth.js'
import authRoutes from './routes/auth.js'
import profileRoutes from './routes/profile.js'
import goalRoutes from './routes/goals.js'
import roadmapRoutes from './routes/roadmap.js'
import progressRoutes from './routes/progress.js'
import practiceRoutes from './routes/practice.js'
import aiRoutes from './routes/ai.js'
import diagnosticRoutes from './routes/diagnostic.js'
import codeRoutes from './routes/code.js'
import systemRoutes from './routes/system.js'

const app = express()
const PORT = process.env.PORT || 5000

// Trust proxy for rate limiting behind reverse proxy
app.set('trust proxy', 1)

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}))

// CORS
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:3000',
  process.env.FRONTEND_URL,
].filter(Boolean)

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true)
    if (allowedOrigins.includes(origin)) return callback(null, true)
    callback(new Error('Not allowed by CORS'))
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
}))

// Body parsing
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))
app.use(cookieParser())

// Global rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { success: false, error: 'RATE_LIMITED', message: 'Too many requests, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
})
app.use(globalLimiter)

// Stricter rate limiting for auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, error: 'RATE_LIMITED', message: 'Too many login attempts, please try again later' },
  standardHeaders: true,
  legacyHeaders: false,
})

// Health check
app.get('/api/health', (_req, res) => {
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

// Public routes
app.use('/api/auth', authLimiter, authRoutes)

// Protected routes
app.use('/api/profile', authMiddleware, profileRoutes)
app.use('/api/goals', authMiddleware, goalRoutes)
app.use('/api/roadmap', authMiddleware, roadmapRoutes)
app.use('/api/progress', authMiddleware, progressRoutes)
app.use('/api/practice', authMiddleware, practiceRoutes)
app.use('/api/ai', authMiddleware, aiRoutes)
app.use('/api/diagnostic', authMiddleware, diagnosticRoutes)
app.use('/api/code', authMiddleware, codeRoutes)

// Admin routes
app.use('/api/system', authMiddleware, systemRoutes)

// API docs
app.get('/api', (_req, res) => {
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

// Error handling
app.use(notFoundHandler)
app.use(errorHandler)

// Start server
const server = createServer(app)

server.listen(PORT, () => {
  console.log(`🚀 SmartPrep Server running on http://localhost:${PORT}`)
  console.log(`📚 API Documentation: http://localhost:${PORT}/api`)
  console.log(`❤️  Health Check: http://localhost:${PORT}/api/health`)
})

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully')
  server.close(() => {
    console.log('Server closed')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully')
  server.close(() => {
    console.log('Server closed')
    process.exit(0)
  })
})
