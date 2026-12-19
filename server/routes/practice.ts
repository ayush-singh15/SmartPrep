// SmartPrep Practice Routes
// Practice questions, attempts, solutions, code runner

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import {
  addPracticeQuestionSchema,
  updatePracticeQuestionSchema,
  togglePracticeQuestionSchema,
  markPracticeSolvedSchema,
  removePracticeQuestionSchema,
  recordPracticeAttemptSchema,
  reviewSolutionSchema,
} from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { runJudge0 } from '../services/code-runner.js'
import { checkDistributedLimit } from '../lib/distributed-rate-limit.js'
import { computeUpdatedStreak } from '../lib/progress-helper.js'

const router = Router()
const MAX_PAGE_SIZE = 50
const MAX_PAGE_OFFSET = 100_000

function boundedPage(value: unknown, fallback: number, maximum: number) {
  const parsed = Number.parseInt(String(value ?? fallback), 10)
  return Number.isFinite(parsed) ? Math.min(Math.max(parsed, 0), maximum) : fallback
}

// ============================================
// LIST PRACTICE QUESTIONS
// ============================================

router.get('/', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { topic, status } = req.query
  const limit = Math.max(1, boundedPage(req.query.limit, 50, MAX_PAGE_SIZE))
  const offset = boundedPage(req.query.offset, 0, MAX_PAGE_OFFSET)

  const where: any = { userId: req.userId }
  if (topic) where.topic = topic
  if (status) where.status = status

  const [items, total] = await Promise.all([
    prisma.practiceItem.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
      skip: offset,
      include: {
        attempts: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    }),
    prisma.practiceItem.count({ where }),
  ])

  res.json(successResponse({
    items,
    pagination: {
      total,
      limit,
      offset,
    },
  }))
}))

// ============================================
// ADD PRACTICE QUESTION
// ============================================

router.post('/', validateBody(addPracticeQuestionSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { title, url, topic, source } = req.body

  const item = await prisma.practiceItem.create({
    data: {
      userId: req.userId,
      title: title.trim(),
      url: url?.trim() || null,
      topic: topic?.trim() || 'General',
      source: source?.trim() || 'Personal',
      status: 'TODO',
    },
  })

  res.status(HttpStatus.CREATED).json(successResponse({ item }, 'Question added to practice queue'))
}))

// ============================================
// TOGGLE PRACTICE QUESTION STATUS
// ============================================

router.post('/toggle', validateBody(togglePracticeQuestionSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { questionId } = req.body

  const item = await prisma.practiceItem.findFirst({
    where: { id: questionId, userId: req.userId },
  })

  if (!item) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Question not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const newStatus = item.status === 'DONE' ? 'TODO' : 'DONE'
  const solvedAt = newStatus === 'DONE' ? new Date() : null

  const updated = await prisma.practiceItem.update({
    where: { id: questionId },
    data: { status: newStatus, solvedAt },
  })

  // Log activity
  await prisma.activity.create({
    data: {
      userId: req.userId,
      text: newStatus === 'DONE' ? `Solved: ${item.title}` : `Reopened: ${item.title}`,
      time: 'Just now',
      color: newStatus === 'DONE' ? 'tertiary' : 'primary',
    },
  })

  res.json(successResponse({ item: updated }))
}))

// ============================================
// MARK PRACTICE SOLVED (with explanation)
// ============================================

router.post('/solve', validateBody(markPracticeSolvedSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { questionId } = req.body

  const item = await prisma.practiceItem.findFirst({
    where: { id: questionId, userId: req.userId },
  })

  if (!item) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Question not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const wasAlreadyDone = item.status === 'DONE'

  const updated = await prisma.practiceItem.update({
    where: { id: questionId },
    data: { status: 'DONE', solvedAt: item.solvedAt || new Date() },
  })

  // Award XP & streak only once per question (prevents repeat-solve XP farming)
  if (!wasAlreadyDone) {
    const gamification = await prisma.gamification.findUnique({ where: { userId: req.userId } })
    if (gamification) {
      const newStreak = computeUpdatedStreak(gamification.streak, gamification.lastSolvedDate)
      const solvedCount = gamification.solvedCount + 1
      const newXp = gamification.xp + 40

      const badgeRules = [
        { id: 'first-solve', condition: solvedCount >= 1 },
        { id: 'ten-solves', condition: solvedCount >= 10 },
        { id: 'fifty-solves', condition: solvedCount >= 50 },
        { id: 'seven-day-streak', condition: newStreak >= 7 },
        { id: 'thirty-day-streak', condition: newStreak >= 30 },
      ]

      const newBadges = badgeRules
        .filter((b) => b.condition && !gamification.badges.includes(b.id))
        .map((b) => b.id)

      await prisma.gamification.update({
        where: { userId: req.userId },
        data: {
          xp: newXp,
          solvedCount,
          lastSolvedDate: new Date(),
          streak: newStreak,
          bestStreak: Math.max(gamification.bestStreak, newStreak),
          badges: [...gamification.badges, ...newBadges],
        },
      })
    }

    await prisma.activity.create({
      data: {
        userId: req.userId,
        text: `Solved: ${item.title}`,
        time: 'Just now',
        color: 'tertiary',
      },
    })
  }

  res.json(successResponse({ item: updated, xpAwarded: !wasAlreadyDone }, 'Question marked as solved'))
}))

// ============================================
// RECORD PRACTICE ATTEMPT
// ============================================

router.post('/attempt', validateBody(recordPracticeAttemptSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { questionId, title, topic, answerLength, quality, feedback } = req.body

  // Enforce ownership to prevent cross-user IDOR attempt injection
  const existingItem = await prisma.practiceItem.findFirst({
    where: { id: questionId, userId: req.userId },
  })
  if (!existingItem) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Question not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const attempt = await prisma.practiceAttempt.create({
    data: {
      userId: req.userId,
      practiceItemId: questionId,
      title,
      topic,
      answerLength,
      quality,
      feedback,
      xpAwarded: quality === 'GOOD',
    },
  })

  res.status(HttpStatus.CREATED).json(successResponse({ attempt }, 'Attempt recorded'))
}))

// ============================================
// REVIEW SOLUTION (with code runner)
// ============================================

router.post('/review', validateBody(reviewSolutionSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { questionId, title, topic, solution, language, testCases } = req.body

  // Enforce ownership check (blocks IDOR writes on another student's PracticeItem)
  const existingItem = await prisma.practiceItem.findFirst({
    where: { id: questionId, userId: req.userId },
  })
  if (!existingItem) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Question not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  // Run code through Judge0 when test cases are provided
  let testResults: any[] | null = null
  let runnerError: string | null = null

  if (Array.isArray(testCases) && testCases.length > 0) {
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

    try {
      testResults = await runJudge0({ language, code: solution, testCases })
    } catch (error) {
      console.error('Code runner error:', error)
      runnerError = 'Code runner unavailable — test cases could not be verified'
    }
  }

  // Determine quality based on code + reasoning AND test execution outcome
  const hasCode = /(function|class|return|for|while|if|const|let|int|public|def|#include)/i.test(solution)
  const hasReasoning = /(complexity|o\s*\(|because|approach|algorithm|time|space)/i.test(solution)
  const testsExecuted = Array.isArray(testResults) && testResults.length > 0
  const allTestsPassed = testsExecuted
    ? testResults!.every((r: any) => r.passed === true)
    : !runnerError

  const quality: 'GOOD' | 'NEEDS_DETAIL' | 'POOR' =
    !allTestsPassed
      ? 'POOR'
      : hasCode && hasReasoning
        ? 'GOOD'
        : 'NEEDS_DETAIL'

  const feedbackMessage = runnerError
    ? runnerError
    : testsExecuted && !allTestsPassed
      ? `One or more test cases failed (${testResults!.filter((r: any) => r.passed).length}/${testResults!.length} passed). Fix failing cases before marking solved.`
      : quality === 'GOOD'
        ? 'Solution verified — code and complexity reasoning look solid.'
        : 'Add a short comment explaining your approach and Time/Space O(...) complexity.'

  const canMarkSolved = quality === 'GOOD' && allTestsPassed
  const shouldAwardXp = canMarkSolved && existingItem.status !== 'DONE'

  // Record attempt
  const attempt = await prisma.practiceAttempt.create({
    data: {
      userId: req.userId,
      practiceItemId: questionId,
      title,
      topic,
      answerLength: solution.length,
      quality,
      feedback: feedbackMessage,
      xpAwarded: shouldAwardXp,
    },
  })

  // Only mark DONE when quality === 'GOOD' AND all executed test cases passed
  let item = existingItem
  if (canMarkSolved) {
    item = await prisma.practiceItem.update({
      where: { id: questionId },
      data: { status: 'DONE', solvedAt: existingItem.solvedAt || new Date() },
    })

    if (shouldAwardXp) {
      const gamification = await prisma.gamification.findUnique({ where: { userId: req.userId } })
      if (gamification) {
        const newStreak = computeUpdatedStreak(gamification.streak, gamification.lastSolvedDate)
        const solvedCount = gamification.solvedCount + 1
        const badgeRules = [
          { id: 'first-solve', condition: solvedCount >= 1 },
          { id: 'ten-solves', condition: solvedCount >= 10 },
          { id: 'fifty-solves', condition: solvedCount >= 50 },
          { id: 'seven-day-streak', condition: newStreak >= 7 },
          { id: 'thirty-day-streak', condition: newStreak >= 30 },
        ]
        const newBadges = badgeRules
          .filter((badge) => badge.condition && !gamification.badges.includes(badge.id))
          .map((badge) => badge.id)
        await prisma.gamification.update({
          where: { userId: req.userId },
          data: {
            xp: gamification.xp + 40,
            solvedCount,
            lastSolvedDate: new Date(),
            streak: newStreak,
            bestStreak: Math.max(gamification.bestStreak, newStreak),
            badges: [...gamification.badges, ...newBadges],
          },
        })
      }
      await prisma.activity.create({
        data: {
          userId: req.userId,
          text: `Solved: ${title}`,
          time: 'Just now',
          color: 'tertiary',
        },
      })
    }
  }

  res.json(successResponse({
    attempt,
    runResult: runnerError
      ? { status: 'ERROR', passed: false, message: runnerError, results: [] }
      : testResults
        ? { status: allTestsPassed ? 'PASSED' : 'FAILED', passed: allTestsPassed, message: feedbackMessage, results: testResults }
        : null,
    item,
    quality,
    message: feedbackMessage,
  }, feedbackMessage))
}))

// ============================================
// REMOVE PRACTICE QUESTION
// ============================================

router.delete('/:id', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { id } = req.params

  const item = await prisma.practiceItem.findFirst({
    where: { id, userId: req.userId },
  })

  if (!item) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Question not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  await prisma.practiceItem.delete({ where: { id } })

  res.json(successResponse(null, 'Question removed'))
}))

// ============================================
// GET TOPICS (for filters)
// ============================================

router.get('/topics/list', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const topics = await prisma.practiceItem.findMany({
    where: { userId: req.userId },
    select: { topic: true },
    distinct: ['topic'],
  })

  res.json(successResponse({ topics: topics.map(t => t.topic).filter(Boolean) }))
}))

// ============================================
// GET WEAK TOPICS (from failed attempts)
// ============================================

router.get('/weak-topics', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const weakTopics = await prisma.practiceAttempt.groupBy({
    by: ['topic'],
    where: {
      userId: req.userId,
      quality: { not: 'GOOD' },
      topic: { not: null },
    },
    _count: { topic: true },
    orderBy: { _count: { topic: 'desc' } },
  })

  res.json(successResponse({
    weakTopics: weakTopics.map(w => ({ topic: w.topic, count: w._count.topic })),
  }))
}))

export default router
