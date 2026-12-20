// SmartPrep Custom Goals, University Exam Mode & Playlist-Driven Roadmap Routes
// Strictly user-scoped (createdByUserId === req.userId) so private plans never leak into the public catalog.

import { Router, Request, Response } from 'express'
import crypto from 'crypto'
import { z } from 'zod'
import { asyncHandler } from '../middleware/error-handler.js'
import { validateBody } from '../middleware/validation.js'
import { prisma } from '../lib/prisma.js'
import { successResponse, createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { checkDistributedLimit } from '../lib/distributed-rate-limit.js'
import { getOrCreateTrackProgress } from '../lib/progress-helper.js'
import { UNIVERSITY_PRESETS, POPULAR_CUSTOM_TEMPLATES } from '../data/universities.js'
import {
  curatePlaylistsWithReasons,
  fetchPlaylistMetadata,
  generateCustomRoadmapAndDailyPlan,
  parseYouTubePlaylistId,
  DailyPlanPayload,
} from '../services/playlist-engine.js'
import { generateExamRescuePlan } from '../services/exam-rescue.js'
import { getOrLoadCached } from '../lib/runtime-cache.js'
import { parseIsoDurationMinutes } from '../services/playlist-engine.js'
import type { StudentContext } from '../services/mentor-agent.js'

const router = Router()

const researchPlaylistsSchema = z.object({
  title: z.string().trim().min(2, 'Goal or subject title is required').max(120),
  kind: z.enum(['CUSTOM', 'UNIVERSITY_EXAM']).optional().default('CUSTOM'),
  university: z.string().trim().max(100).optional(),
  course: z.string().trim().max(100).optional(),
  examDate: z.string().trim().max(40).optional().nullable(),
  dailyStudyHours: z.coerce.number().min(0.5).max(12).optional().default(2),
})

const inspectPlaylistSchema = z.object({
  playlistUrl: z.string().trim().min(8, 'Paste a valid YouTube playlist URL or ID').max(400),
})

const generateGoalSchema = z.object({
  title: z.string().trim().min(2, 'Goal or subject title is required').max(120),
  kind: z.enum(['CUSTOM', 'UNIVERSITY_EXAM']).optional().default('CUSTOM'),
  university: z.string().trim().max(100).optional().nullable(),
  course: z.string().trim().max(100).optional().nullable(),
  semester: z.string().trim().max(40).optional().nullable(),
  syllabusText: z.string().trim().max(4000).optional().nullable(),
  examDate: z.string().trim().max(40).optional().nullable(),
  dailyStudyHours: z.coerce.number().min(0.5).max(12).optional().default(2),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']).optional().default('BEGINNER'),
  playlistUrl: z.string().trim().max(400).optional().nullable(),
  playlistTitle: z.string().trim().max(160).optional().nullable(),
})

const dayProgressSchema = z.object({
  toggleLectureId: z.string().trim().max(120).optional(),
  markRevisionDay: z.coerce.number().int().min(1).max(180).optional(),
  toggleCompleteDay: z.coerce.number().int().min(1).max(180).optional(),
  actualMinutesSpent: z.coerce.number().min(5).max(600).optional(),
})

async function buildLightStudentContext(userId: string): Promise<StudentContext> {
  const [progress, profile] = await Promise.all([
    getOrCreateTrackProgress(userId),
    prisma.profile.findUnique({ where: { userId } }),
  ])
  return {
    goalId: progress?.goalId || profile?.currentGoalId || 'custom',
    goalTitle: progress?.goal?.title || 'Custom Learning Plan',
    currentStageTitle: null,
    currentStageNumber: 1,
    totalStages: 5,
    currentTopics: [],
    overallPercent: progress?.overallPercent || 0,
    weeklyHours: Number(progress?.weeklyHours || 0),
    weeklyTarget: Number(progress?.weeklyTarget || 8),
    streak: progress?.streak || 0,
    dailyMinutes: Math.round((Number(profile?.dailyStudyHours) || 2) * 60),
    weakTopics: [],
    openPracticeTitles: [],
  }
}

// ============================================
// GET UNIVERSITY PRESETS (AKTU, KU, DU) & POPULAR CUSTOM TEMPLATES
// ============================================

router.get('/universities', asyncHandler(async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600')
  res.json(
    successResponse({
      universities: UNIVERSITY_PRESETS,
      templates: POPULAR_CUSTOM_TEMPLATES,
      youtubeApiConfigured: Boolean(process.env.YOUTUBE_API_KEY),
    })
  )
}))

// ============================================
// RESEARCH TOP 2–3 VERIFIED PLAYLISTS WITH REASONS
// ============================================

router.post('/research-playlists', validateBody(researchPlaylistsSchema), asyncHandler(async (req: Request, res: Response) => {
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

  const student = await buildLightStudentContext(req.userId)
  const playlists = await curatePlaylistsWithReasons({
    queryTitle: req.body.title,
    kind: req.body.kind,
    university: req.body.university,
    course: req.body.course,
    examDate: req.body.examDate || null,
    dailyStudyHours: req.body.dailyStudyHours,
    student,
  })

  res.json(
    successResponse({
      playlists,
      youtubeApiConfigured: Boolean(process.env.YOUTUBE_API_KEY),
    })
  )
}))

// ============================================
// INSPECT A USER-PASTED YOUTUBE PLAYLIST LINK
// ============================================

router.post('/inspect-playlist', validateBody(inspectPlaylistSchema), asyncHandler(async (req: Request, res: Response) => {
  const { playlistUrl } = req.body
  const playlistId = parseYouTubePlaylistId(playlistUrl)
  if (!playlistId) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Could not find a YouTube playlist ID (`?list=...`) in that URL.', HttpStatus.BAD_REQUEST)
    )
    return
  }

  const meta = await fetchPlaylistMetadata(playlistUrl)
  if (!meta) {
    res.status(HttpStatus.UNPROCESSABLE_ENTITY).json(
      createErrorResponse(
        ErrorCodes.NOT_FOUND,
        'Could not fetch videos from that playlist right now (it may be private or restricted). You can still generate a custom syllabus roadmap without it.',
        HttpStatus.UNPROCESSABLE_ENTITY
      )
    )
    return
  }

  res.json(
    successResponse({
      playlist: {
        ...meta,
        estimatedHours: Math.round((meta.totalMinutes / 60) * 10) / 10,
        previewLectures: meta.lectures.slice(0, 8),
      },
    })
  )
}))

// ============================================
// GENERATE & SAVE USER-SCOPED CUSTOM GOAL / UNIVERSITY EXAM ROADMAP
// ============================================

router.post('/generate', validateBody(generateGoalSchema), asyncHandler(async (req: Request, res: Response) => {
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

  const {
    title,
    kind,
    university,
    course,
    semester,
    syllabusText,
    examDate,
    dailyStudyHours,
    difficulty,
    playlistUrl,
  } = req.body

  // Enforce reasonable per-user custom goal cap (20) to protect DB storage
  const existingCustomCount = await prisma.goal.count({
    where: { createdByUserId: req.userId },
  })
  if (existingCustomCount >= 20) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(
        ErrorCodes.VALIDATION_ERROR,
        'You have reached the limit of 20 custom goals. Delete an old custom goal before creating a new one.',
        HttpStatus.BAD_REQUEST
      )
    )
    return
  }

  const playlist = playlistUrl && parseYouTubePlaylistId(playlistUrl)
    ? await fetchPlaylistMetadata(playlistUrl).catch(() => null)
    : null

  const student = await buildLightStudentContext(req.userId)
  const { stages, dailyPlan } = await generateCustomRoadmapAndDailyPlan({
    title,
    kind,
    university: university || null,
    course: course || null,
    semester: semester || null,
    syllabusText: syllabusText || null,
    examDate: examDate || null,
    dailyStudyHours,
    playlist,
    student,
  })

  const suffix = crypto.randomBytes(5).toString('hex')
  const goalId = kind === 'UNIVERSITY_EXAM' ? `exam-${suffix}` : `custom-${suffix}`
  const displayTitle =
    kind === 'UNIVERSITY_EXAM' && university
      ? `${university.toUpperCase()} — ${title}`
      : title
  const subtitle =
    kind === 'UNIVERSITY_EXAM'
      ? [university?.toUpperCase(), course, semester].filter(Boolean).join(' · ') || 'University Exam Plan'
      : `Custom AI Roadmap · ${dailyPlan.days.length} days`
  const description = playlist
    ? `Curated day-by-day plan from "${playlist.title}" (${playlist.lectures.length} lectures, ~${dailyPlan.totalHours}h) with matched practice and pre-day revision.`
    : `Structured ${stages.length}-${kind === 'UNIVERSITY_EXAM' ? 'unit' : 'stage'} roadmap with daily watch, practice & active-recall revision schedule.`

  const parsedExamDate = examDate ? new Date(examDate) : null
  const validExamDate = parsedExamDate && Number.isFinite(parsedExamDate.getTime()) ? parsedExamDate : null

  const created = await prisma.$transaction(async (tx) => {
    const goal = await tx.goal.create({
      data: {
        id: goalId,
        title: displayTitle.slice(0, 120),
        subtitle: subtitle.slice(0, 140),
        icon: kind === 'UNIVERSITY_EXAM' ? 'school' : 'auto_awesome',
        description: description.slice(0, 320),
        duration: `${dailyPlan.days.length} days`,
        stagesCount: stages.length,
        difficulty,
        implemented: true,
        order: 99,
        createdByUserId: req.userId!,
        kind,
        university: university || null,
        course: course || null,
        examDate: validExamDate,
        playlistUrl: playlist?.playlistUrl || (playlistUrl && /^https?:\/\//i.test(playlistUrl) ? playlistUrl : null),
        playlistTitle: playlist?.title || req.body.playlistTitle || null,
        dailyPlan: dailyPlan as any,
        stages: {
          create: stages.map((s) => ({
            id: `${goalId}-stage-${s.stageNumber}`,
            stageNumber: s.stageNumber,
            code: s.code,
            title: s.title,
            subtitle: s.subtitle,
            topics: s.topics,
            resources: s.resources as any,
            outcome: s.outcome,
            todayFocus: s.todayFocus,
            todayDescription: s.todayDescription,
            estimatedMinutes: s.estimatedMinutes,
            estimatedHours: s.estimatedHours,
            order: s.stageNumber,
          })),
        },
      },
      include: {
        stages: { orderBy: { stageNumber: 'asc' } },
      },
    })

    const firstStageId = goal.stages[0]?.id || null
    const progress = await tx.progress.upsert({
      where: { userId_goalId: { userId: req.userId!, goalId: goal.id } },
      update: {},
      create: {
        userId: req.userId!,
        goalId: goal.id,
        currentStageId: firstStageId,
        completedStages: [],
        overallPercent: 0,
        weeklyHours: 0,
        weeklyTarget: Math.max(4, Math.round(dailyStudyHours * 6)),
        streak: student.streak || 0,
        bestStreak: student.streak || 0,
        masteredTopics: [],
      },
      include: { goal: true, currentStage: true },
    })

    await tx.profile.upsert({
      where: { userId: req.userId! },
      update: { currentGoalId: goal.id, dailyStudyHours: Math.max(1, Math.round(dailyStudyHours)) },
      create: { userId: req.userId!, currentGoalId: goal.id, dailyStudyHours: Math.max(1, Math.round(dailyStudyHours)) },
    })

    await Promise.all([
      tx.gamification.upsert({
        where: { userId: req.userId! },
        update: { xp: { increment: 30 } },
        create: { userId: req.userId!, xp: 30, solvedCount: 0, streak: 1, bestStreak: 1, badges: [] },
      }),
      tx.activity.create({
        data: {
          userId: req.userId!,
          text: `Created ${kind === 'UNIVERSITY_EXAM' ? 'Exam' : 'Custom'} Roadmap: ${displayTitle.slice(0, 56)} (+30 XP)`,
          time: 'Just now',
          color: 'primary',
        },
      }),
    ])

    return { goal, progress }
  })

  res.json(
    successResponse({
      goal: created.goal,
      progress: created.progress,
      xpAwarded: 30,
    }, 'Custom roadmap generated')
  )
}))

// ============================================
// UPDATE DAILY PLAYLIST PROGRESS (Adaptive Pacing Telemetry)
// ============================================

router.patch('/:goalId/day-progress', validateBody(dayProgressSchema), asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { goalId } = req.params
  const goal = await prisma.goal.findUnique({ where: { id: goalId } })
  if (!goal || goal.createdByUserId !== req.userId) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Custom goal not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  const plan = (goal.dailyPlan || null) as DailyPlanPayload | null
  if (!plan || !Array.isArray(plan.days)) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'This goal does not have a daily playlist plan', HttpStatus.BAD_REQUEST)
    )
    return
  }

  const completedLectures = new Set<string>(Array.isArray(plan.completedLectureIds) ? plan.completedLectureIds : [])
  const completedDays = new Set<number>(Array.isArray(plan.completedDays) ? plan.completedDays : [])
  const revisionCompletedDays = new Set<number>(Array.isArray(plan.revisionCompletedDays) ? plan.revisionCompletedDays : [])

  let xpAwarded = 0
  const { toggleLectureId, markRevisionDay, toggleCompleteDay, actualMinutesSpent } = req.body

  if (toggleLectureId) {
    if (completedLectures.has(toggleLectureId)) completedLectures.delete(toggleLectureId)
    else completedLectures.add(toggleLectureId)
  }

  if (markRevisionDay) {
    if (revisionCompletedDays.has(markRevisionDay)) revisionCompletedDays.delete(markRevisionDay)
    else revisionCompletedDays.add(markRevisionDay)
  }

  let pacingFactor = Number(plan.userPacingFactor) || 1.0
  if (toggleCompleteDay) {
    if (completedDays.has(toggleCompleteDay)) {
      completedDays.delete(toggleCompleteDay)
    } else {
      completedDays.add(toggleCompleteDay)
      xpAwarded = 15
      const dayObj = plan.days.find((d) => d.day === toggleCompleteDay)
      if (dayObj) {
        dayObj.lectures.forEach((l) => completedLectures.add(l.videoId))
        if (actualMinutesSpent) {
          const planned = Math.max(20, dayObj.watchMinutes + dayObj.practiceMinutes + dayObj.revisionMinutes)
          const ratio = Math.max(0.5, Math.min(2.0, actualMinutesSpent / planned))
          pacingFactor = Math.round((0.7 * pacingFactor + 0.3 * ratio) * 100) / 100
        }
      }
    }
  }

  const updatedPlan: DailyPlanPayload = {
    ...plan,
    userPacingFactor: pacingFactor,
    completedLectureIds: Array.from(completedLectures),
    completedDays: Array.from(completedDays).sort((a, b) => a - b),
    revisionCompletedDays: Array.from(revisionCompletedDays).sort((a, b) => a - b),
  }

  const overallPercent = plan.days.length > 0
    ? Math.min(100, Math.round((updatedPlan.completedDays.length / plan.days.length) * 100))
    : 0

  await prisma.$transaction(async (tx) => {
    await tx.goal.update({
      where: { id: goalId },
      data: { dailyPlan: updatedPlan as any },
    })

    await tx.progress.updateMany({
      where: { userId: req.userId!, goalId },
      data: { overallPercent, lastActivityAt: new Date() },
    })

    if (xpAwarded > 0) {
      await tx.gamification.upsert({
        where: { userId: req.userId! },
        update: { xp: { increment: xpAwarded } },
        create: { userId: req.userId!, xp: xpAwarded, solvedCount: 0, streak: 1, bestStreak: 1, badges: [] },
      })
      await tx.activity.create({
        data: {
          userId: req.userId!,
          text: `Completed Day ${toggleCompleteDay} of ${goal.title.slice(0, 44)} (+${xpAwarded} XP)`,
          time: 'Just now',
          color: 'tertiary',
        },
      })
    }
  })

  res.json(
    successResponse({
      goalId,
      dailyPlan: updatedPlan,
      overallPercent,
      xpAwarded,
    })
  )
}))

// ============================================
// 80/20 MULTI-SUBJECT EXAM RESCUE PLANNER
// ============================================

const examRescueSchema = z.object({
  university: z.string().trim().min(2).max(100).optional().default('AKTU'),
  course: z.string().trim().min(2).max(100).optional().default('B.Tech CSE'),
  totalDays: z.coerce.number().int().min(1).max(60).default(10),
  dailyStudyHours: z.coerce.number().min(1).max(14).default(6),
  targetMarks: z.coerce.number().int().min(28).max(68).default(48),
  saveAsGoal: z.boolean().optional().default(false),
  subjects: z
    .array(
      z.object({
        name: z.string().trim().min(2).max(100),
        priority: z.enum(['weak', 'medium', 'strong']).optional().default('medium'),
      })
    )
    .min(1, 'Add at least 1 subject')
    .max(10, 'Maximum 10 subjects per rescue plan'),
})

router.post('/exam-rescue', validateBody(examRescueSchema), asyncHandler(async (req: Request, res: Response) => {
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

  const { university, course, totalDays, dailyStudyHours, targetMarks, subjects, saveAsGoal } = req.body
  const student = await buildLightStudentContext(req.userId)

  const rescuePlan = await generateExamRescuePlan({
    university,
    course,
    totalDays,
    dailyStudyHours,
    targetMarks,
    subjects,
    student,
  })

  if (!saveAsGoal) {
    res.json(successResponse({ rescuePlan }))
    return
  }

  // Persist as a single user-scoped University Exam Crunch Goal with Day 1..N dailyPlan
  const existingCustomCount = await prisma.goal.count({ where: { createdByUserId: req.userId } })
  if (existingCustomCount >= 20) {
    res.json(successResponse({ rescuePlan, saved: false, message: 'Limit of 20 custom goals reached; plan returned without saving.' }))
    return
  }

  const goalId = `exam-rescue-${crypto.randomBytes(4).toString('hex')}`
  const title = `${university.toUpperCase()} 80/20 Rescue (${subjects.length} Subjects · ${totalDays}d)`
  const examDate = new Date(Date.now() + totalDays * 24 * 60 * 60 * 1000)

  const dailyPlan: DailyPlanPayload = {
    kind: 'UNIVERSITY_EXAM',
    playlistUrl: rescuePlan.subjects[0]?.recommendedPlaylist?.url || null,
    playlistTitle: `80/20 High-Yield Plan — Target ${targetMarks}/70`,
    channelName: `${university.toUpperCase()} Exam Rescue`,
    totalLectures: rescuePlan.subjects.reduce((sum, s) => sum + s.mustDoTopics.length, 0),
    totalHours: rescuePlan.totalAvailableHours,
    examDate: examDate.toISOString().slice(0, 10),
    daysAvailable: totalDays,
    dailyTargetMinutes: Math.round(dailyStudyHours * 60),
    recommendedDailyMinutes: Math.round(dailyStudyHours * 60),
    paceWarning: null,
    generatedAt: rescuePlan.generatedAt,
    userPacingFactor: 1.0,
    completedDays: [],
    completedLectureIds: [],
    revisionCompletedDays: [],
    days: rescuePlan.days.map((d) => ({
      day: d.day,
      label: d.label,
      unitOrStageTitle: d.subjects.map((s) => s.name).join(' + '),
      isRevisionDay: d.isRevisionDay,
      watchMinutes: Math.round(d.subjects.reduce((sum, s) => sum + s.minutes, 0) * 0.6),
      practiceMinutes: Math.round(d.subjects.reduce((sum, s) => sum + s.minutes, 0) * 0.25),
      revisionMinutes: Math.round(d.subjects.reduce((sum, s) => sum + s.minutes, 0) * 0.15),
      lectures: d.subjects.map((s, si) => {
        const sp = rescuePlan.subjects.find((p) => p.name === s.name)
        return {
          index: si + 1,
          videoId: `r-d${d.day}-${si}`,
          title: `${s.name}: ${s.focusTopics.join(' · ').slice(0, 110)}`,
          url: sp?.recommendedPlaylist?.url || `https://www.youtube.com/results?search_query=${encodeURIComponent(`${s.name} ${university} one shot`)}`,
          durationMinutes: s.minutes,
        }
      }),
      practiceQuestions: d.subjects.map((s, si) => ({
        id: `rd${d.day}-q${si}`,
        title: `${s.name} — ${s.action}: ${s.focusTopics[0] || s.name}`,
        topic: s.name,
        kind: d.isRevisionDay ? 'long-10m' : 'short-2m',
      })),
      revisionPrompts: d.day === 1 ? [] : [`Quick 10m recall of yesterday's high-yield topics before starting Day ${d.day}.`],
    })),
  }

  const created = await prisma.$transaction(async (tx) => {
    const goal = await tx.goal.create({
      data: {
        id: goalId,
        title: title.slice(0, 120),
        subtitle: `Target ${targetMarks}/70 · ${totalDays}d × ${dailyStudyHours}h/day`,
        icon: 'bolt',
        description: `80/20 high-yield exam rescue cutting ${subjects.length} subjects down to top repeated topics for ${targetMarks}/70 marks.`,
        duration: `${totalDays} days`,
        stagesCount: rescuePlan.subjects.length,
        difficulty: 'INTERMEDIATE',
        implemented: true,
        order: 98,
        createdByUserId: req.userId!,
        kind: 'UNIVERSITY_EXAM',
        university,
        course,
        examDate,
        playlistUrl: dailyPlan.playlistUrl,
        playlistTitle: dailyPlan.playlistTitle,
        dailyPlan: dailyPlan as any,
        stages: {
          create: rescuePlan.subjects.map((sp, idx) => ({
            id: `${goalId}-stage-${idx + 1}`,
            stageNumber: idx + 1,
            code: `SUBJ-0${idx + 1}`,
            title: `${sp.name} (${sp.allocatedHours}h · ${sp.estimatedMarksCoverage})`,
            subtitle: `${sp.priority.toUpperCase()} priority · Skip ${sp.skipForNow.length} low-ROI topics`,
            topics: sp.mustDoTopics.map((t) => `${t.unit}: ${t.topic} (${t.expectedMarks}m)`),
            resources: sp.recommendedPlaylist ? [{ type: 'video', title: sp.recommendedPlaylist.title, url: sp.recommendedPlaylist.url }] : [],
            outcome: `Cover ${sp.estimatedMarksCoverage} marks in ~${sp.allocatedHours} hours`,
            todayFocus: sp.mustDoTopics[0]?.topic || sp.name,
            todayDescription: `Skip for now: ${sp.skipForNow.join('; ') || 'Low-frequency theory'}`,
            estimatedMinutes: sp.allocatedMinutes,
            estimatedHours: sp.allocatedHours,
            order: idx + 1,
          })),
        },
      },
      include: { stages: { orderBy: { stageNumber: 'asc' } } },
    })

    const progress = await tx.progress.upsert({
      where: { userId_goalId: { userId: req.userId!, goalId: goal.id } },
      update: {},
      create: {
        userId: req.userId!,
        goalId: goal.id,
        currentStageId: goal.stages[0]?.id || null,
        completedStages: [],
        overallPercent: 0,
        weeklyHours: 0,
        weeklyTarget: Math.round(dailyStudyHours * 7),
        streak: student.streak || 0,
        bestStreak: student.streak || 0,
        masteredTopics: [],
      },
      include: { goal: true, currentStage: true },
    })

    await tx.profile.upsert({
      where: { userId: req.userId! },
      update: { currentGoalId: goal.id },
      create: { userId: req.userId!, currentGoalId: goal.id, dailyStudyHours: Math.round(dailyStudyHours) },
    })

    await tx.gamification.upsert({
      where: { userId: req.userId! },
      update: { xp: { increment: 35 } },
      create: { userId: req.userId!, xp: 35, solvedCount: 0, streak: 1, bestStreak: 1, badges: [] },
    })

    return { goal, progress }
  })

  res.json(successResponse({ rescuePlan, saved: true, goal: created.goal, progress: created.progress, xpAwarded: 35 }))
}))

// ============================================
// ON-DEMAND EXACT YOUTUBE LECTURE VIDEO FOR AN IMPORTANT TOPIC
// ============================================

const topicVideoSchema = z.object({
  subject: z.string().trim().min(2).max(120),
  topic: z.string().trim().min(2).max(140),
  university: z.string().trim().max(80).optional().default('AKTU'),
})

router.post('/topic-video', validateBody(topicVideoSchema), asyncHandler(async (req: Request, res: Response) => {
  const { subject, topic, university } = req.body
  const cleanSubject = subject.replace(/\[BACKLOG\]/gi, '').trim()
  const query = `${topic} ${cleanSubject} ${university} lecture`.replace(/\s+/g, ' ').trim()
  const cacheKey = `yt:video:${query.toLowerCase().slice(0, 100)}`

  const videoResult = await getOrLoadCached(cacheKey, 24 * 60 * 60 * 1000, async () => {
    const apiKey = process.env.YOUTUBE_API_KEY
    if (apiKey) {
      try {
        const searchRes = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=2&videoEmbeddable=true&q=${encodeURIComponent(query)}&key=${encodeURIComponent(apiKey)}`,
          { signal: AbortSignal.timeout(8000) }
        )
        if (searchRes.ok) {
          const searchJson: any = await searchRes.json()
          const videos = searchJson?.items || []
          const ids = videos.map((v: any) => v?.id?.videoId).filter(Boolean)
          const durMap = new Map<string, number>()

          if (ids.length > 0) {
            const detailRes = await fetch(
              `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(ids.join(','))}&key=${encodeURIComponent(apiKey)}`,
              { signal: AbortSignal.timeout(8000) }
            )
            if (detailRes.ok) {
              const detailJson: any = await detailRes.json()
              for (const d of detailJson?.items || []) {
                if (d?.id && d?.contentDetails?.duration) {
                  durMap.set(d.id, parseIsoDurationMinutes(d.contentDetails.duration))
                }
              }
            }
          }

          if (videos.length > 0) {
            return videos.map((v: any) => {
              const vid = v.id.videoId
              return {
                videoId: vid,
                title: String(v.snippet?.title || topic).replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"'),
                channelName: String(v.snippet?.channelTitle || 'YouTube'),
                url: `https://www.youtube.com/watch?v=${vid}`,
                durationMinutes: durMap.get(vid) || 15,
                source: 'youtube-api' as const,
              }
            })
          }
        }
      } catch {
        // Fallback cleanly to direct YouTube search URL
      }
    }

    return [
      {
        videoId: null,
        title: `${topic} — ${cleanSubject} Lecture`,
        channelName: 'YouTube Direct Search',
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
        durationMinutes: null,
        source: 'search-fallback' as const,
      },
    ]
  })

  res.json(successResponse({ videos: videoResult }))
}))

// ============================================
// DELETE USER-OWNED CUSTOM GOAL
// ============================================

router.delete('/:goalId', asyncHandler(async (req: Request, res: Response) => {
  if (!req.userId) {
    res.status(HttpStatus.UNAUTHORIZED).json(
      createErrorResponse(ErrorCodes.UNAUTHORIZED, 'Authentication required', HttpStatus.UNAUTHORIZED)
    )
    return
  }

  const { goalId } = req.params
  const goal = await prisma.goal.findUnique({ where: { id: goalId } })
  if (!goal || goal.createdByUserId !== req.userId) {
    res.status(HttpStatus.NOT_FOUND).json(
      createErrorResponse(ErrorCodes.NOT_FOUND, 'Custom goal not found', HttpStatus.NOT_FOUND)
    )
    return
  }

  await prisma.$transaction(async (tx) => {
    await tx.goal.delete({ where: { id: goalId } })
    const profile = await tx.profile.findUnique({ where: { userId: req.userId! } })
    if (profile?.currentGoalId === goalId) {
      await tx.profile.update({
        where: { userId: req.userId! },
        data: { currentGoalId: 'backend-developer' },
      })
    }
  })

  res.json(successResponse({ deletedGoalId: goalId, fallbackGoalId: 'backend-developer' }, 'Custom goal deleted'))
}))

export default router
