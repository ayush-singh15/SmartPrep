// SmartPrep Diagnostic Routes
// Diagnostic quiz, weak area tracking

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { submitDiagnosticSchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { getOrLoadCached } from '../lib/runtime-cache.js'

const router = Router()

// ============================================
// GET DIAGNOSTIC QUIZ
// ============================================

router.get('/quiz', asyncHandler(async (_req: Request, res: Response) => {
  const sanitized = await getOrLoadCached('diagnostic:quiz', 10 * 60_000, async () => {
    const questions = await prisma.diagnosticQuestion.findMany({
      where: { active: true },
      orderBy: { order: 'asc' },
      select: {
        id: true,
        topic: true,
        question: true,
        options: true,
        explanation: true,
      },
    })
    return questions.map((q) => ({
      ...q,
      options: (q.options as any[]).map((o) => ({ text: o.text })),
    }))
  })

  res.setHeader('Cache-Control', 'private, max-age=300')
  res.json(successResponse({ questions: sanitized }))
}))

// ============================================
// SUBMIT DIAGNOSTIC QUIZ
// ============================================

router.post('/submit', validateBody(submitDiagnosticSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { answers } = req.body

  // Get all questions with correct answers
  const questions = await prisma.diagnosticQuestion.findMany({
    where: { active: true },
    orderBy: { order: 'asc' },
  })

  let score = 0
  const results = []

  for (const q of questions) {
    const submitted = answers.find((a: any) => a.questionId === q.id)
    const selectedIdx = submitted?.selectedIndex ?? -1
    const options = q.options as any[]
    const isCorrect = selectedIdx >= 0 && options[selectedIdx]?.correct === true

    if (isCorrect) score++

    results.push({
      questionId: q.id,
      isCorrect,
      correctIndex: options.findIndex(o => o.correct),
      explanation: q.explanation,
    })
  }

  const passed = score >= Math.ceil(questions.length * 0.6) // 60% to pass

  // If passed, resolve one weak area
  let resolvedWeakArea = null
  if (passed) {
    const weak = await prisma.weakArea.findFirst({
      where: { userId: req.userId, resolved: false },
      orderBy: { createdAt: 'asc' },
    })

    if (weak) {
      await prisma.weakArea.update({
        where: { id: weak.id },
        data: { resolved: true, resolvedAt: new Date() },
      })
      resolvedWeakArea = weak

      // Log activity
      await prisma.activity.create({
        data: {
          userId: req.userId,
          text: `Diagnostic Patch Verified (${score}/${questions.length} scored)`,
          time: 'Just now',
          color: 'tertiary',
        },
      })
    }
  }

  // Record attempt
  await prisma.diagnosticAttempt.create({
    data: {
      userId: req.userId,
      score,
      totalQuestions: questions.length,
      passed,
      answers: answers as any,
      resolvedWeakAreaId: resolvedWeakArea?.id,
    },
  })

  // Get remaining weak areas
  const remainingWeakAreas = await prisma.weakArea.findMany({
    where: { userId: req.userId, resolved: false },
    orderBy: { createdAt: 'asc' },
  })

  res.json(successResponse({
    score,
    total: questions.length,
    passed,
    results,
    remainingWeakAreas,
    resolvedWeakArea,
  }))
}))

// ============================================
// GET DIAGNOSTIC HISTORY
// ============================================

router.get('/history', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const attempts = await prisma.diagnosticAttempt.findMany({
    where: { userId: req.userId },
    orderBy: { createdAt: 'desc' },
    take: 10,
  })

  res.json(successResponse({ attempts }))
}))

export default router
