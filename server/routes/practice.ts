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

  const updated = await prisma.practiceItem.update({
    where: { id: questionId },
    data: { status: 'DONE', solvedAt: new Date() },
  })

  // Update gamification (XP, streak, badges)
  const gamification = await prisma.gamification.findUnique({ where: { userId: req.userId } })
  if (gamification) {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    const lastSolved = gamification.lastSolvedDate ? new Date(gamification.lastSolvedDate) : null
    let newStreak = gamification.streak

    if (lastSolved) {
      lastSolved.setHours(0, 0, 0, 0)
      if (lastSolved.getTime() === yesterday.getTime()) {
        newStreak = gamification.streak + 1
      } else if (lastSolved.getTime() !== today.getTime()) {
        newStreak = 1
      }
    } else {
      newStreak = 1
    }

    const solvedCount = gamification.solvedCount + 1
    const newXp = gamification.xp + 40

    // Check badges
    const badgeRules = [
      { id: 'first-solve', condition: solvedCount >= 1 },
      { id: 'ten-solves', condition: solvedCount >= 10 },
      { id: 'fifty-solves', condition: solvedCount >= 50 },
      { id: 'seven-day-streak', condition: newStreak >= 7 },
      { id: 'thirty-day-streak', condition: newStreak >= 30 },
    ]

    const newBadges = badgeRules
      .filter(b => b.condition && !gamification.badges.includes(b.id))
      .map(b => b.id)

    await prisma.gamification.update({
      where: { userId: req.userId },
      data: {
        xp: newXp,
        solvedCount,
        lastSolvedDate: today,
        streak: newStreak,
        bestStreak: Math.max(gamification.bestStreak, newStreak),
        badges: [...gamification.badges, ...newBadges],
      },
    })
  }

  // Log activity
  await prisma.activity.create({
    data: {
      userId: req.userId,
      text: `Solved: ${item.title}`,
      time: 'Just now',
      color: 'tertiary',
    },
  })

  res.json(successResponse({ item: updated }, 'Question marked as solved'))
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

  // Run code through Judge0
  let runResult = null
  if (testCases && testCases.length > 0) {
    try {
      runResult = await runJudge0({ language, code: solution, testCases })
    } catch (error) {
      console.error('Code runner error:', error)
      runResult = { status: 'ERROR', message: 'Code runner unavailable', results: [] }
    }
  }

  // Determine quality based on code + reasoning
  const hasCode = /(function|class|return|for|while|if|const|let|int|public|def)/i.test(solution)
  const hasReasoning = /(complexity|because|approach|algorithm|time|space)/i.test(solution)
  const quality = hasCode && hasReasoning ? 'GOOD' : 'NEEDS_DETAIL'

  const runSummary = runResult && !Array.isArray(runResult) ? runResult : null

  // Record attempt
  const attempt = await prisma.practiceAttempt.create({
    data: {
      userId: req.userId,
      practiceItemId: questionId,
      title,
      topic,
      answerLength: solution.length,
      quality,
      feedback: runSummary?.message || (quality === 'GOOD' ? 'Good solution' : 'Add reasoning and complexity analysis'),
      xpAwarded: quality === 'GOOD' && (!runSummary || runSummary.status === 'PASSED'),
    },
  })

  // If good quality and tests pass, mark as solved
  let item = null
  if (quality === 'GOOD' && (!runSummary || runSummary.status === 'PASSED')) {
    item = await prisma.practiceItem.update({
      where: { id: questionId },
      data: { status: 'DONE', solvedAt: new Date() },
    })

    // Update gamification consistently with the /practice/solve endpoint.
    const gamification = await prisma.gamification.findUnique({ where: { userId: req.userId } })
    if (gamification) {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      const yesterday = new Date(today)
      yesterday.setDate(today.getDate() - 1)
      const lastSolved = gamification.lastSolvedDate ? new Date(gamification.lastSolvedDate) : null
      if (lastSolved) lastSolved.setHours(0, 0, 0, 0)
      const newStreak = !lastSolved ? 1 : lastSolved.getTime() === yesterday.getTime() ? gamification.streak + 1 : lastSolved.getTime() === today.getTime() ? gamification.streak : 1
      const solvedCount = gamification.solvedCount + 1
      const badgeRules = [{ id: 'first-solve', condition: solvedCount >= 1 }, { id: 'ten-solves', condition: solvedCount >= 10 }, { id: 'fifty-solves', condition: solvedCount >= 50 }, { id: 'seven-day-streak', condition: newStreak >= 7 }, { id: 'thirty-day-streak', condition: newStreak >= 30 }]
      const newBadges = badgeRules.filter(badge => badge.condition && !gamification.badges.includes(badge.id)).map(badge => badge.id)
      await prisma.gamification.update({ where: { userId: req.userId }, data: { xp: gamification.xp + 40, solvedCount, lastSolvedDate: new Date(), streak: newStreak, bestStreak: Math.max(gamification.bestStreak, newStreak), badges: [...gamification.badges, ...newBadges] } })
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

  res.json(successResponse({
    attempt,
    runResult,
    item,
    quality,
  }, quality === 'GOOD' ? 'Solution reviewed successfully' : 'Solution needs more detail'))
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
