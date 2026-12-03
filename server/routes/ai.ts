// SmartPrep AI Routes
// AI Kernel assistant with context-aware responses

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { queryAISchema } from '../lib/validators.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'

const router = Router()

// ============================================
// INTENT DETECTION & CONTEXT BUILDING
// ============================================

const INTENTS: Array<[string, string[]]> = [
  ['today', ['today', 'study now', 'what should i study', 'plan for today', 'directive']],
  ['missed', ['missed', 'adjust', 'behind', 'skipped', 'lazy', 'catch up']],
  ['next', ['after', 'next', 'comes after', 'upcoming', 'future']],
  ['practice', ['practice', 'question', 'quiz', 'problem', 'exercise']],
  ['weak', ['weak', 'gap', 'improve', 'struggle', 'telemetry']],
  ['progress', ['progress', 'status', 'how am i', 'report', 'metric']],
]

function detectIntent(message: string): string {
  const m = message.toLowerCase()
  for (const [intent, words] of INTENTS) {
    if (words.some(w => m.includes(w))) return intent
  }
  return 'help'
}

async function buildContext(userId: string) {
  const [user, progress, profile, weakAreas, practice, attempts] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, include: { profile: true } }),
    prisma.progress.findUnique({ where: { userId } }),
    prisma.profile.findUnique({ where: { userId } }),
    prisma.weakArea.findMany({ where: { userId, resolved: false } }),
    prisma.practiceItem.findMany({ where: { userId, status: { not: 'DONE' } } }),
    prisma.practiceAttempt.findMany({ where: { userId } }),
  ])

  const roadmap = await prisma.goal.findUnique({
    where: { id: progress?.goalId || 'backend-developer' },
    include: { stages: { orderBy: { stageNumber: 'asc' } } },
  })

  if (!progress || !roadmap) return null

  const completed = progress.completedStages || []
  const currentStage = roadmap.stages.find(s => s.id === progress.currentStageId && !completed.includes(s.id)) || null
  const currentIdx = currentStage ? roadmap.stages.indexOf(currentStage) : roadmap.stages.length
  const nextStage = roadmap.stages[currentIdx + 1] || null

  const touched = [...completed, currentStage?.id].filter(Boolean)
  const activeWeak = weakAreas.filter(w => touched.includes(w.stageId))
  const dailyMin = Math.round((Number(profile?.dailyStudyHours) || 2) * 60)

  return {
    user,
    profile,
    progress,
    roadmap: roadmap.stages,
    completed,
    current: currentStage,
    next: nextStage,
    weak: activeWeak,
    dailyMin,
    weakPracticeTopics: Array.from(new Set(attempts.filter(a => a.quality !== 'GOOD').map(a => a.topic).filter(Boolean))),
    solvedPractice: practice.filter(q => q.status === 'DONE').length,
  }
}

// ============================================
// REPLY BUILDERS
// ============================================

function buildReply(intent: string, ctx: any): string {
  if (!ctx.current) {
    return `You have completed all ${ctx.roadmap.length} stages of **${ctx.profile?.currentGoalId || 'your goal'}**. Revise weak areas and start building portfolio projects.`
  }

  switch (intent) {
    case 'today': {
      const session = Math.min(ctx.current.estimatedMinutes || 45, ctx.dailyMin)
      const rest = ctx.dailyMin - session
      let reply = `Your current stage is **${ctx.current.title}** (Stage ${ctx.current.stageNumber}/${ctx.roadmap.length}).\n\n`
      reply += `Today I recommend: **${ctx.current.todayFocus || ctx.current.topics[0]}** for about **${session} minutes**.\n`
      if (ctx.current.todayDescription) reply += `${ctx.current.todayDescription}\n`
      if (ctx.weak.length && rest >= 15) {
        reply += `\nWith your remaining ${rest} min, patch a weak area: *${ctx.weak[0].topic}*.`
      } else {
        reply += `\nAfter that, continue with the next incomplete topic in this stage.`
      }
      return reply
    }

    case 'missed': {
      const left = Math.max(0, (ctx.progress.weeklyTarget || 8) - (ctx.progress.weeklyHours || 0))
      return `No problem — let's recover without burning out.\n\n` +
        `You're at **${ctx.progress.overallPercent}%** on your goal, current stage **${ctx.current.title}**.\n\n` +
        `Adjusted 3-day plan:\n` +
        `→ **Day 1:** Quick revision of ${ctx.current.topics[0]} — 30 min\n` +
        `→ **Day 2:** ${ctx.current.todayFocus || ctx.current.topics[0]} — ${Math.min(ctx.dailyMin, 60)} min\n` +
        `→ **Day 3:** Practice problems + 1 weak area — ${Math.min(ctx.dailyMin, 60)} min\n\n` +
        `You need **${left.toFixed(1)}h** more to hit this week's ${ctx.progress.weeklyTarget}h target.\n*Consistency beats intensity.*`
    }

    case 'next': {
      if (!ctx.next) {
        return `**${ctx.current.title}** is your final stage! Finish it to complete the full roadmap.`
      }
      return `After **${ctx.current.title}**, the next milestone is:\n\n` +
        `**Stage ${ctx.next.stageNumber} → ${ctx.next.title}**\n` +
        `Topics: ${ctx.next.topics.join(', ')}\n` +
        (ctx.next.estimatedHours ? `\nEstimated: ~${ctx.next.estimatedHours} hours\n` : '') +
        `\n🔒 Unlocks immediately when Stage ${ctx.current.stageNumber} is verified.`
    }

    case 'practice': {
      const topics: string[] = ctx.current.topics.slice(0, 5)
      return `Practice set for **${ctx.current.title}**:\n\n` +
        topics.map((topic: string, i: number) =>
          `**${i + 1}.** ${topic}: ${['explain it in your own words and write one example.',
            'solve one easy problem.', 'solve one medium problem.', 'find a common mistake and fix it.',
            'teach it to a friend in 2 minutes.'][i]}`
        ).join('\n') +
        `\n\n*Start with ${topics[0]} — it is the foundation for the rest.*`
    }

    case 'weak': {
      if (!ctx.weak.length) {
        return `No weak areas flagged yet. Keep completing sessions and I'll flag topics where you struggle.`
      }
      return `You have **${ctx.weak.length} flagged knowledge gap${ctx.weak.length > 1 ? 's' : ''}**:\n\n` +
        ctx.weak.map((w: any) => `⚠️ **${w.topic}** — ${w.action} (${w.timeEstimate})`).join('\n') +
        `\n\nFix these before moving on — later stages build on them.`
    }

    case 'progress': {
      const lines = ctx.roadmap.map((s: any) =>
        ctx.completed.includes(s.id) ? `✅ Stage ${s.stageNumber} — ${s.title}` :
        s === ctx.current ? `🔄 Stage ${s.stageNumber} — ${s.title} (in progress)` :
        `🔒 Stage ${s.stageNumber} — ${s.title}`
      ).join('\n')
      const pct = Math.round(((ctx.progress.weeklyHours || 0) / (ctx.progress.weeklyTarget || 8)) * 100)
      return `**Progress Report**\n\n` +
        `Overall: **${ctx.progress.overallPercent}%** (${ctx.completed.length}/${ctx.roadmap.length} stages)\n\n` +
        `${lines}\n\n` +
        `This week: **${ctx.progress.weeklyHours}h / ${ctx.progress.weeklyTarget}h** (${pct}%) • Streak: ${ctx.progress.streak} days`
    }

    default: {
      return `I'm the **SmartPrep AI Kernel** for your roadmap.\n\n` +
        (ctx.current ? `You're on **${ctx.current.title}** with **${ctx.progress.overallPercent}%** overall progress.\n\n` : '') +
        `I can help with:\n` +
        `→ What to study today\n` +
        `→ Recovery plans if you missed days\n` +
        `→ What comes next in your roadmap\n` +
        `→ Practice questions\n` +
        `→ Weak areas & progress reports\n\n` +
        `Try asking: "What should I focus on today?"`
    }
  }
}

// ============================================
// AI KERNEL ENDPOINT
// ============================================

router.post('/kernel', validateBody(queryAISchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { message } = req.body
  const ctx = await buildContext(req.userId)

  if (!ctx) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'User progress not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const intent = detectIntent(message)
  const reply = buildReply(intent, ctx)

  res.json(successResponse({
    reply,
    intent,
    timestamp: new Date().toISOString(),
  }))
}))

// ============================================
// QUICK PROMPTS
// ============================================

router.get('/prompts', asyncHandler(async (_req: Request, res: Response) => {
  const prompts = [
    'What should I focus on today?',
    'I missed a few days — help me restart',
    'What should I learn after this?',
    'Give me a quick practice set',
    'Which topics need attention?',
    'How am I progressing?',
  ]
  res.json(successResponse({ prompts }))
}))

export default router
