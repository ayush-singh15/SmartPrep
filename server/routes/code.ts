// SmartPrep Code Runner Routes
// Judge0 integration for code execution

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { runCodeSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { runJudge0 } from '../services/code-runner.js'
import { checkDistributedLimit } from '../lib/distributed-rate-limit.js'

const router = Router()
const MAX_HISTORY_LIMIT = 50
const MAX_HISTORY_OFFSET = 100_000

// ============================================
// LANGUAGE PATTERNS (basic validation)
// ============================================

const LANGUAGE_PATTERNS: Record<string, RegExp> = {
  JavaScript: /(function|const\s+\w+|let\s+\w+|return|=>|console\.log)/,
  Python: /(def\s+\w+|return|for\s+\w+|while\s+|print\s*\()/,
  Java: /(class\s+\w+|public\s+|static\s+|return)/,
  'C++': /(#include\s*<|int\s+main|class\s+\w+|std::|return)/,
  C: /(#include\s*<|int\s+main|printf\s*\(|return)/,
}

const LANGUAGE_IDS: Record<string, number> = {
  JavaScript: 63,
  Python: 71,
  Java: 62,
  'C++': 54,
  C: 50,
}

const MAX_EXECUTIONS_PER_WINDOW = 20
const EXECUTION_WINDOW_MS = 60 * 60 * 1000
const executionBuckets = new Map<string, { count: number; resetAt: number }>()

// ============================================
// RUN CODE
// ============================================

router.post('/run', validateBody(runCodeSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { language, code, testCases } = req.body
  const source = code.trim()

  const distributedLimit = await checkDistributedLimit('code', req.userId, 20, '1 h')
  if (!distributedLimit.success) {
    res.status(HttpStatus.TOO_MANY_REQUESTS).json(
      createErrorResponse(
        ErrorCodes.RATE_LIMITED,
        'Code execution limit reached. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
        { retryAfter: Math.max(1, Math.ceil((distributedLimit.reset - Date.now()) / 1000)) }
      )
    )
    return
  }

  const now = Date.now()
  const bucket = executionBuckets.get(req.userId)
  if (!bucket || bucket.resetAt <= now) {
    executionBuckets.set(req.userId, { count: 1, resetAt: now + EXECUTION_WINDOW_MS })
  } else if (bucket.count >= MAX_EXECUTIONS_PER_WINDOW) {
    res.status(HttpStatus.TOO_MANY_REQUESTS).json(
      createErrorResponse(
        ErrorCodes.RATE_LIMITED,
        'Code execution limit reached. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
        { retryAfter: Math.ceil((bucket.resetAt - now) / 1000) }
      )
    )
    return
  } else {
    bucket.count += 1
  }

  if (source.length < 10) {
    res.json(successResponse({
      status: 'rejected',
      passed: false,
      message: 'Code is too short',
      results: [],
    }))
    return
  }

  // Basic language pattern validation
  if (!LANGUAGE_PATTERNS[language]?.test(source)) {
    res.json(successResponse({
      status: 'rejected',
      passed: false,
      message: `No recognizable ${language} solution structure found.`,
      results: [],
    }))
    return
  }

  // Normalize test cases
  const cases = (testCases || []).slice(0, 10).map((test: any, index: number) => ({
    id: test.id || index + 1,
    input: String(test.input || '').slice(0, 2000),
    expected: String(test.expected || '').slice(0, 2000),
  }))

  // Execute via Judge0
  let results
  try {
    results = await runJudge0({ language, code: source, testCases: cases })
  } catch (error) {
    console.error('Judge0 error:', error)
    res.status(HttpStatus.BAD_GATEWAY).json(
      createErrorResponse(ErrorCodes.EXTERNAL_SERVICE_ERROR, 'Code runner unavailable', HttpStatus.BAD_GATEWAY)
    )
    return
  }

  const passed = results.length > 0 && results.every((r: any) => r.passed)

  // Log execution
  await prisma.codeExecution.create({
    data: {
      userId: req.userId,
      language,
      code: source,
      testCases: cases as any,
      results: results as any,
      status: passed ? 'PASSED' : 'FAILED',
      passed,
    },
  })

  res.json(successResponse({
    status: passed ? 'passed' : 'failed',
    passed,
    message: passed ? 'All test cases passed.' : 'One or more test cases failed.',
    results,
  }))
}))

// ============================================
// GET EXECUTION HISTORY
// ============================================

router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const requestedLimit = Number.parseInt(String(req.query.limit ?? '20'), 10)
  const requestedOffset = Number.parseInt(String(req.query.offset ?? '0'), 10)
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(Math.max(requestedLimit, 1), MAX_HISTORY_LIMIT)
    : 20
  const offset = Number.isFinite(requestedOffset)
    ? Math.min(Math.max(requestedOffset, 0), MAX_HISTORY_OFFSET)
    : 0

  const [executions, total] = await Promise.all([
    prisma.codeExecution.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
    }),
    prisma.codeExecution.count({ where: { userId: req.userId } }),
  ])

  res.json(successResponse({
    executions,
    pagination: {
      total,
      limit,
      offset,
    },
  }))
}))

// ============================================
// SUPPORTED LANGUAGES
// ============================================

router.get('/languages', asyncHandler(async (_req: Request, res: Response) => {
  res.json(successResponse({
    languages: [
      { id: 'JavaScript', name: 'JavaScript', version: 'Node.js 18', extensions: ['.js', '.mjs'] },
      { id: 'Python', name: 'Python', version: 'Python 3.11', extensions: ['.py'] },
      { id: 'Java', name: 'Java', version: 'OpenJDK 17', extensions: ['.java'] },
      { id: 'C++', name: 'C++', version: 'GCC 12', extensions: ['.cpp', '.cc', '.cxx'] },
      { id: 'C', name: 'C', version: 'GCC 12 (C17)', extensions: ['.c'] },
    ],
  }))
}))

export default router
