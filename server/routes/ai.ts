// SmartPrep AI Mentor Routes
// Real multi-provider LLM Study Mentor (DSA Solver, Code Debugger, Study Coach)
// grounded in the student's live Neon PostgreSQL telemetry.

import { Router, Request, Response } from 'express'
import { z } from 'zod'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import {
  getMentorProviderStatus,
  runMentorAgent,
  streamMentorAgent,
  runMockInterviewAgent,
  StudentContext,
} from '../services/mentor-agent.js'
import { fetchCachedGoalDetail } from './goals.js'
import { checkDistributedLimit } from '../lib/distributed-rate-limit.js'
import { getOrCreateTrackProgress } from '../lib/progress-helper.js'

const router = Router()

const feedbackSchema = z.object({
  interactionId: z.string().min(1, 'Interaction ID is required'),
  feedback: z.enum(['HELPFUL', 'NOT_HELPFUL']),
})

function sanitizeForStorage(text: string, maxLen: number): string {
  return text
    .replace(/(Bearer\s+[A-Za-z0-9._-]+)/gi, 'Bearer [REDACTED]')
    .replace(/\b(sk-[A-Za-z0-9_-]{16,}|AIza[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9_-]{16,})\b/g, '[REDACTED_KEY]')
    .slice(0, maxLen)
}

const mentorQuerySchema = z.object({
  message: z.string().trim().min(1, 'Message is required').max(4000, 'Message is too long'),
  mode: z.enum(['dsa', 'debug', 'coach']).optional().default('dsa'),
  hintFirst: z.boolean().optional().default(false),
  language: z.enum(['JavaScript', 'Python', 'Java', 'C++', 'C']).optional().default('JavaScript'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(12000),
      })
    )
    .max(12)
    .optional()
    .default([]),
})

async function buildStudentContext(userId: string): Promise<StudentContext | null> {
  const [progress, profile, weakAreas, practice, attempts] = await Promise.all([
    getOrCreateTrackProgress(userId),
    prisma.profile.findUnique({ where: { userId } }),
    prisma.weakArea.findMany({ where: { userId, resolved: false } }),
    prisma.practiceItem.findMany({ where: { userId, status: { not: 'DONE' } }, take: 10 }),
    prisma.practiceAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 25 }),
  ])

  const goalId = progress?.goalId || profile?.currentGoalId || 'backend-developer'
  const roadmap = await fetchCachedGoalDetail(goalId)

  const completed = progress?.completedStages || []
  const stages = roadmap?.stages || []
  const currentStage =
    stages.find((s) => s.id === progress?.currentStageId && !completed.includes(s.id)) ||
    stages.find((s) => !completed.includes(s.id)) ||
    null

  const attemptWeak = attempts
    .filter((a) => String(a.quality).toUpperCase() !== 'GOOD' && a.topic)
    .map((a) => a.topic as string)

  const weakTopics = Array.from(new Set([...attemptWeak, ...weakAreas.map((w) => w.topic)]))

  return {
    goalId,
    goalTitle: roadmap?.title || goalId.replace(/-/g, ' '),
    currentStageTitle: currentStage?.title || null,
    currentStageNumber: currentStage?.stageNumber || stages.length,
    totalStages: stages.length,
    currentTopics: currentStage?.topics || [],
    overallPercent: progress?.overallPercent || 0,
    weeklyHours: Number(progress?.weeklyHours || 0),
    weeklyTarget: Number(progress?.weeklyTarget || 8),
    streak: progress?.streak || 0,
    dailyMinutes: Math.round((Number(profile?.dailyStudyHours) || 2) * 60),
    weakTopics,
    openPracticeTitles: practice.map((p) => p.title),
  }
}

// ============================================
// MENTOR STATUS (no secrets exposed)
// ============================================

router.get('/status', asyncHandler(async (_req: Request, res: Response) => {
  res.json(successResponse(getMentorProviderStatus()))
}))

// ============================================
// AI MENTOR ENDPOINT
// ============================================

router.post('/kernel', validateBody(mentorQuerySchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  // Per-user LLM rate limit (protects shared API keys from automated abuse)
  const aiLimit = await checkDistributedLimit('ai', req.userId, 40, '1 h')
  if (!aiLimit.success) {
    res.status(HttpStatus.TOO_MANY_REQUESTS).json(
      createErrorResponse(
        ErrorCodes.RATE_LIMITED,
        'AI Mentor hourly limit reached. Take a short practice break and try again soon.',
        HttpStatus.TOO_MANY_REQUESTS,
        { retryAfter: Math.max(1, Math.ceil((aiLimit.reset - Date.now()) / 1000)) }
      )
    )
    return
  }

  const { message, mode, hintFirst, language, history } = req.body
  const student = await buildStudentContext(req.userId)

  if (!student) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Student context not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const result = await runMentorAgent({
    message,
    mode,
    hintFirst,
    language,
    history,
    student,
  })

  let interactionId: string | null = null
  try {
    const saved = await prisma.mentorInteraction.create({
      data: {
        userId: req.userId,
        mode,
        language,
        prompt: sanitizeForStorage(message, 4000),
        response: sanitizeForStorage(result.reply, 8000),
        provider: result.provider,
        model: result.model,
      },
      select: { id: true },
    })
    interactionId = saved.id
  } catch (err) {
    console.warn('Mentor interaction logging skipped:', err)
  }

  res.json(
    successResponse({
      interactionId,
      reply: result.reply,
      provider: result.provider,
      model: result.model,
      mode: result.mode,
      suggestedPractice: result.suggestedPractice || null,
      timestamp: new Date().toISOString(),
    })
  )
}))

// ============================================
// REAL-TIME STREAMING AI MENTOR (SSE)
// ============================================

router.post('/stream', validateBody(mentorQuerySchema), async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { message, mode, hintFirst, language, history } = req.body
  let student: StudentContext | null = null
  try {
    student = await buildStudentContext(req.userId)
  } catch {
    student = null
  }

  if (!student) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Student context not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
  res.setHeader('Cache-Control', 'no-cache, no-transform')
  res.setHeader('Connection', 'keep-alive')
  res.setHeader('X-Accel-Buffering', 'no')
  res.flushHeaders?.()

  let closed = false
  req.on('close', () => {
    closed = true
  })

  const sendEvent = (payload: Record<string, unknown>) => {
    if (closed) return
    res.write(`data: ${JSON.stringify(payload)}\n\n`)
  }

  try {
    const result = await streamMentorAgent(
      { message, mode, hintFirst, language, history, student },
      (delta) => sendEvent({ delta })
    )

    let interactionId: string | null = null
    try {
      const saved = await prisma.mentorInteraction.create({
        data: {
          userId: req.userId,
          mode,
          language,
          prompt: sanitizeForStorage(message, 4000),
          response: sanitizeForStorage(result.reply, 8000),
          provider: result.provider,
          model: result.model,
        },
        select: { id: true },
      })
      interactionId = saved.id
    } catch {
      // Non-blocking interaction logging
    }

    sendEvent({
      done: true,
      interactionId,
      reply: result.reply,
      provider: result.provider,
      model: result.model,
      mode: result.mode,
      suggestedPractice: result.suggestedPractice || null,
    })
  } catch (err) {
    console.warn('SSE mentor stream error:', err)
    sendEvent({ error: 'Stream interrupted' })
  } finally {
    if (!closed) res.end()
  }
})

// ============================================
// AI MOCK INTERVIEW ROOM
// ============================================

const mockInterviewSchema = z.object({
  action: z.enum(['start', 'respond', 'evaluate']),
  roundType: z.enum(['dsa', 'system-design', 'cs-core']).default('dsa'),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).default('Medium'),
  language: z.enum(['JavaScript', 'Python', 'Java', 'C++', 'C']).optional().default('JavaScript'),
  answer: z.string().max(6000).optional(),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        text: z.string().max(12000),
      })
    )
    .max(16)
    .optional()
    .default([]),
})

router.post('/interview', validateBody(mockInterviewSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { action, roundType, difficulty, language, answer, history } = req.body
  const student = await buildStudentContext(req.userId)
  if (!student) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Student context not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const result = await runMockInterviewAgent({
    action,
    roundType,
    difficulty,
    language,
    answer,
    history,
    student,
  })

  let xpAwarded = 0
  if (action === 'evaluate' && result.scorecard) {
    xpAwarded = result.scorecard.overallScore >= 75 ? 60 : 35
    await Promise.all([
      prisma.gamification
        .upsert({
          where: { userId: req.userId },
          update: { xp: { increment: xpAwarded } },
          create: { userId: req.userId, xp: xpAwarded, solvedCount: 0, streak: 1, bestStreak: 1, badges: [] },
        })
        .catch(() => null),
      prisma.activity
        .create({
          data: {
            userId: req.userId,
            text: `Completed ${difficulty} ${roundType.toUpperCase()} Mock Interview (${result.scorecard.overallScore}/100 · +${xpAwarded} XP)`,
            time: 'Just now',
            color: 'tertiary',
          },
        })
        .catch(() => null),
    ])
  }

  res.json(
    successResponse({
      reply: result.reply,
      provider: result.provider,
      model: result.model,
      scorecard: result.scorecard || null,
      xpAwarded,
    })
  )
}))

// ============================================
// MENTOR FEEDBACK & PRIVACY DELETION
// ============================================

router.post('/feedback', validateBody(feedbackSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { interactionId, feedback } = req.body
  const updated = await prisma.mentorInteraction.updateMany({
    where: { id: interactionId, userId: req.userId },
    data: { feedback },
  })

  if (updated.count === 0) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Interaction not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  res.json(successResponse({ interactionId, feedback }, 'Feedback recorded'))
}))

router.delete('/interactions', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const deleted = await prisma.mentorInteraction.deleteMany({
    where: { userId: req.userId },
  })

  res.json(successResponse({ deletedCount: deleted.count }, 'Mentor history cleared'))
}))

// ============================================
// AI RESUME / PROJECT BULLET REVIEWER
// ============================================

const resumeReviewSchema = z.object({
  resumeText: z.string().trim().min(20, 'Please paste at least 20 characters of resume or project text').max(8000),
  targetRole: z.string().trim().min(2).max(120).optional().default('Software Engineer Intern'),
  targetCompanyType: z.enum(['startup', 'faang', 'backend', 'campus']).optional().default('startup'),
})

router.post('/resume-review', validateBody(resumeReviewSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const aiLimit = await checkDistributedLimit('ai', req.userId, 40, '1 h')
  if (!aiLimit.success) {
    res.status(HttpStatus.TOO_MANY_REQUESTS).json(
      createErrorResponse(ErrorCodes.RATE_LIMITED, 'Hourly AI limit reached. Try again later.', HttpStatus.TOO_MANY_REQUESTS)
    )
    return
  }

  const { resumeText, targetRole, targetCompanyType } = req.body
  const student = await buildStudentContext(req.userId)
  if (!student) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Student context not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const prompt = [
    `You are a Senior Engineering Hiring Manager & ATS specialist reviewing a student's resume / project bullets for a **${targetRole}** role (${targetCompanyType} track).`,
    `Return your review in clean Markdown with these exact sections:`,
    `### ATS Verdict & Score`,
    `Start with a single line: \`SCORE: <number 0-100>/100\`, then 2 concise sentences on overall impact.`,
    `### Missing High-Value Keywords`,
    `Give 5-8 comma-separated keywords as a bullet list that are missing for ${targetRole}.`,
    `### Rewritten STAR Impact Bullets`,
    `Rewrite 3-4 of their weakest bullets using strong action verbs + metrics + tech stack (Action -> Scale/Tech -> Measurable Result).`,
    `### Top 3 Quick Fixes`,
    `Numbered list of concrete edits they can make in 10 minutes.`,
    `Do NOT use raw LaTeX dollar signs ($...$).`,
    ``,
    `Resume / Project Text:`,
    sanitizeForStorage(resumeText, 6500),
  ].join('\n')

  const result = await runMentorAgent({
    message: prompt,
    mode: 'coach',
    hintFirst: false,
    language: 'JavaScript',
    history: [],
    student,
  })

  const scoreMatch = result.reply.match(/SCORE:\s*(\d{1,3})/i)
  const atsScore = scoreMatch ? Math.max(0, Math.min(100, Number(scoreMatch[1]))) : 72

  await Promise.all([
    prisma.gamification
      .upsert({
        where: { userId: req.userId },
        update: { xp: { increment: 25 } },
        create: { userId: req.userId, xp: 25, solvedCount: 0, streak: 1, bestStreak: 1, badges: [] },
      })
      .catch(() => null),
    prisma.activity
      .create({
        data: {
          userId: req.userId,
          text: `Reviewed resume for ${targetRole} (ATS ${atsScore}/100 · +25 XP)`,
          time: 'Just now',
          color: 'primary',
        },
      })
      .catch(() => null),
  ])

  res.json(
    successResponse({
      atsScore,
      reply: result.reply,
      provider: result.provider,
      model: result.model,
      xpAwarded: 25,
    })
  )
}))

// ============================================
// SMART CODE DIFF & OPTIMAL APPROACH COMPARISON
// ============================================

const compareCodeSchema = z.object({
  problemTitle: z.string().trim().min(2).max(160).optional().default('DSA Problem'),
  language: z.enum(['JavaScript', 'Python', 'Java', 'C++', 'C']).optional().default('JavaScript'),
  userCode: z.string().trim().min(10, 'Paste at least 10 characters of code').max(8000),
})

router.post('/compare-code', validateBody(compareCodeSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const aiLimit = await checkDistributedLimit('ai', req.userId, 40, '1 h')
  if (!aiLimit.success) {
    res.status(HttpStatus.TOO_MANY_REQUESTS).json(
      createErrorResponse(ErrorCodes.RATE_LIMITED, 'Hourly AI limit reached. Try again later.', HttpStatus.TOO_MANY_REQUESTS)
    )
    return
  }

  const { problemTitle, language, userCode } = req.body
  const student = await buildStudentContext(req.userId)
  if (!student) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Student context not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const prompt = [
    `Analyze the student's **${language}** solution for **${problemTitle}** and compare it against the optimal interview approach.`,
    `Structure your response strictly with these sections:`,
    `### Complexity Delta`,
    `Provide a Markdown table comparing \`Your Solution\` vs \`Optimal Approach\` with columns: Approach | Time | Space | Bottleneck.`,
    `### Optimal ${language} Solution`,
    `Return ONE clean fenced \`\`\`${language.toLowerCase()} code block with the optimal implementation.`,
    `### Key Improvements`,
    `List 3 concise bullets explaining what changed and why it matters for edge cases or performance.`,
    `Do NOT use raw LaTeX dollar signs ($...$).`,
    ``,
    `Student Code:`,
    '```',
    sanitizeForStorage(userCode, 6000),
    '```',
  ].join('\n')

  const result = await runMentorAgent({
    message: prompt,
    mode: 'dsa',
    hintFirst: false,
    language,
    history: [],
    student,
  })

  const codeMatch = result.reply.match(/```[a-zA-Z0-9+#-]*\n([\s\S]*?)```/)
  const optimalCode = codeMatch ? codeMatch[1].trim() : ''

  res.json(
    successResponse({
      reply: result.reply,
      optimalCode,
      provider: result.provider,
      model: result.model,
    })
  )
}))

// ============================================
// QUICK PROMPTS
// ============================================

router.get('/prompts', asyncHandler(async (_req: Request, res: Response) => {
  const prompts = [
    'Solve LRU Cache in O(1) with step-by-step explanation',
    'Explain Sliding Window vs Two Pointers with code',
    'Build my 45-minute study plan for today',
    'Ask me a Backend / System Design mock interview question',
    'Help me debug a binary search infinite loop',
  ]
  res.json(successResponse({ prompts }))
}))

export default router
