// SmartPrep Public Live Study Pulse Route
// Anonymized, Edge/RAM-cached (20s) community activity feed for Landing & Dashboard motivation.
// Zero PII (first name + last initial only, no emails/IDs/IPs).

import { Router, Request, Response } from 'express'
import { asyncHandler } from '../middleware/error-handler.js'
import { prisma } from '../lib/prisma.js'
import { successResponse } from '../lib/api-response.js'
import { getOrLoadCached } from '../lib/runtime-cache.js'
import { getActiveHeartbeatCount } from '../lib/telemetry.js'

const router = Router()

function anonymizeName(fullName?: string | null): string {
  const parts = String(fullName || 'Student').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Student'
  if (parts.length === 1) return parts[0].slice(0, 14)
  return `${parts[0].slice(0, 14)} ${parts[parts.length - 1][0].toUpperCase()}.`
}

function formatTimeAgo(date: Date): string {
  const diffSec = Math.max(5, Math.round((Date.now() - date.getTime()) / 1000))
  if (diffSec < 60) return 'just now'
  const mins = Math.floor(diffSec / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  return `${days}d ago`
}

function formatGoalTitle(goalId?: string | null): string {
  if (!goalId) return 'Engineering Track'
  return goalId
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ')
}

router.get('/', asyncHandler(async (_req: Request, res: Response) => {
  const dbSnapshot = await getOrLoadCached('public:study-pulse', 20_000, async () => {
    const now = Date.now()
    const twoHoursAgo = new Date(now - 2 * 60 * 60 * 1000)
    const twentyFourHoursAgo = new Date(now - 24 * 60 * 60 * 1000)
    const weekAgo = new Date(now - 7 * 24 * 60 * 60 * 1000)

    const [
      totalLearners,
      activeRecentDb,
      active24hDb,
      weeklySessionsAgg,
      totalSolved,
      trackGroups,
      recentActivities,
      recentSessions,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { lastLoginAt: { gte: twoHoursAgo } } }),
      prisma.user.count({ where: { lastLoginAt: { gte: twentyFourHoursAgo } } }),
      prisma.studySession.aggregate({
        where: { completedAt: { gte: weekAgo } },
        _count: { _all: true },
        _sum: { durationMinutes: true },
      }),
      prisma.practiceItem.count({ where: { status: 'DONE' } }),
      prisma.progress.groupBy({
        by: ['goalId'],
        _count: { _all: true },
      }),
      prisma.activity.findMany({
        orderBy: { createdAt: 'desc' },
        take: 8,
        select: {
          id: true,
          text: true,
          createdAt: true,
          user: {
            select: {
              name: true,
              profile: { select: { currentGoalId: true } },
            },
          },
        },
      }),
      prisma.studySession.findMany({
        orderBy: { completedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          durationMinutes: true,
          completedAt: true,
          stage: { select: { title: true } },
          user: {
            select: {
              name: true,
              profile: { select: { currentGoalId: true } },
            },
          },
        },
      }),
    ])

    const feedFromActivities = recentActivities.map((a) => ({
      id: `act-${a.id}`,
      actor: anonymizeName(a.user?.name),
      track: formatGoalTitle(a.user?.profile?.currentGoalId),
      action: String(a.text || 'Completed a study milestone').slice(0, 90),
      timeAgo: formatTimeAgo(a.createdAt),
      ts: a.createdAt.getTime(),
      kind: /solved/i.test(a.text) ? 'solve' : /stage/i.test(a.text) ? 'stage' : 'study',
    }))

    const feedFromSessions = recentSessions.map((s) => ({
      id: `ses-${s.id}`,
      actor: anonymizeName(s.user?.name),
      track: formatGoalTitle(s.user?.profile?.currentGoalId),
      action: `Focused ${s.durationMinutes}m on ${s.stage?.title || 'Core Engineering'}`,
      timeAgo: formatTimeAgo(s.completedAt),
      ts: s.completedAt.getTime(),
      kind: 'session',
    }))

    const feed = [...feedFromActivities, ...feedFromSessions]
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 8)
      .map(({ ts: _ts, ...item }) => item)

    const activeTracks = trackGroups
      .map((g) => ({
        goalId: g.goalId,
        title: formatGoalTitle(g.goalId),
        learners: g._count._all,
      }))
      .sort((a, b) => b.learners - a.learners)
      .slice(0, 4)

    return {
      totalLearners,
      activeRecentDb,
      active24hDb,
      sessionsThisWeek: weeklySessionsAgg._count._all || 0,
      hoursThisWeek: Math.round(((weeklySessionsAgg._sum.durationMinutes || 0) / 60) * 10) / 10,
      problemsSolvedTotal: totalSolved,
      activeTracks,
      feed,
    }
  })

  const liveHeartbeats = getActiveHeartbeatCount(15 * 60_000)
  const studyingNow = Math.max(liveHeartbeats, dbSnapshot.activeRecentDb, 1)

  res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=20, stale-while-revalidate=120')
  res.setHeader('CDN-Cache-Control', 'public, s-maxage=20, stale-while-revalidate=120')
  res.json(
    successResponse({
      studyingNow,
      activeToday: Math.max(studyingNow, dbSnapshot.active24hDb),
      totalLearners: dbSnapshot.totalLearners,
      sessionsThisWeek: dbSnapshot.sessionsThisWeek,
      hoursThisWeek: dbSnapshot.hoursThisWeek,
      problemsSolvedTotal: dbSnapshot.problemsSolvedTotal,
      activeTracks: dbSnapshot.activeTracks,
      feed: dbSnapshot.feed,
      updatedAt: new Date().toISOString(),
    })
  )
}))

export default router
