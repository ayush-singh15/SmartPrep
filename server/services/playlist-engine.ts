// SmartPrep Real YouTube Playlist Ingestion, Curation & Daily Scheduler Engine
// Never invents fake playlist URLs: uses YouTube Data API v3 when YOUTUBE_API_KEY is configured,
// with a safe public YouTube HTML parser fallback and verified search-link baselines.

import { runMentorAgent, StudentContext } from './mentor-agent.js'
import { getOrLoadCached } from '../lib/runtime-cache.js'
import { findUniversitySubjectPreset } from '../data/universities.js'

export interface PlaylistLecture {
  index: number
  videoId: string
  title: string
  url: string
  durationMinutes: number
}

export interface PlaylistMetadata {
  playlistId: string
  playlistUrl: string
  title: string
  channelName: string
  totalVideos: number
  totalMinutes: number
  lectures: PlaylistLecture[]
  source: 'youtube-api' | 'youtube-public' | 'curated-search'
}

export interface CuratedPlaylistOption {
  id: string
  title: string
  channelName: string
  url: string
  playlistId: string | null
  videoCount: number
  estimatedHours: number
  style: 'Full Unit 1–5' | 'One-Shot Revision' | 'Hands-On Course'
  bestFor: string
  reasons: string[]
  source: 'youtube-api' | 'youtube-public' | 'curated-search'
}

export interface DailyPlanPractice {
  id: string
  title: string
  topic: string
  kind: 'short-2m' | 'long-10m' | 'mcq' | 'coding' | 'case'
}

export interface DailyPlanDay {
  day: number
  label: string
  unitOrStageTitle: string
  isRevisionDay: boolean
  watchMinutes: number
  practiceMinutes: number
  revisionMinutes: number
  lectures: PlaylistLecture[]
  practiceQuestions: DailyPlanPractice[]
  revisionPrompts: string[]
}

export interface DailyPlanPayload {
  kind: 'CUSTOM' | 'UNIVERSITY_EXAM'
  playlistUrl: string | null
  playlistTitle: string | null
  channelName: string | null
  totalLectures: number
  totalHours: number
  examDate: string | null
  daysAvailable: number | null
  dailyTargetMinutes: number
  recommendedDailyMinutes: number
  paceWarning: string | null
  generatedAt: string
  userPacingFactor: number
  completedDays: number[]
  completedLectureIds: string[]
  revisionCompletedDays: number[]
  days: DailyPlanDay[]
}

export interface GeneratedStageBlueprint {
  stageNumber: number
  code: string
  title: string
  subtitle: string
  topics: string[]
  resources: Array<{ type: string; title: string; url?: string }>
  outcome: string
  todayFocus: string
  todayDescription: string
  estimatedMinutes: number
  estimatedHours: number
}

const YT_FETCH_TIMEOUT_MS = 8_000
const SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours
const PLAYLIST_CACHE_TTL_MS = 12 * 60 * 60 * 1000 // 12 hours

const YT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
}

export function parseYouTubePlaylistId(rawUrl: string): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null
  const trimmed = rawUrl.trim()
  if (/^[A-Za-z0-9_-]{12,64}$/.test(trimmed) && (trimmed.startsWith('PL') || trimmed.startsWith('OL') || trimmed.startsWith('UU') || trimmed.startsWith('RD'))) {
    return trimmed
  }
  try {
    const parsed = new URL(trimmed)
    const listParam = parsed.searchParams.get('list')
    if (listParam && /^[A-Za-z0-9_-]{8,80}$/.test(listParam)) {
      return listParam
    }
  } catch {
    const m = trimmed.match(/[?&]list=([A-Za-z0-9_-]{8,80})/)
    if (m) return m[1]
  }
  return null
}

export function parseIsoDurationMinutes(iso: string): number {
  if (!iso) return 15
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 15
  const hrs = Number(m[1] || 0)
  const mins = Number(m[2] || 0)
  const secs = Number(m[3] || 0)
  const total = hrs * 60 + mins + (secs >= 30 ? 1 : 0)
  return Math.max(1, total)
}

function parseLengthTextToMinutes(text?: string | null): number {
  if (!text) return 15
  const parts = String(text).trim().split(':').map((p) => Number(p))
  if (parts.some((n) => !Number.isFinite(n))) return 15
  if (parts.length === 3) {
    return Math.max(1, Math.round(parts[0] * 60 + parts[1] + parts[2] / 60))
  }
  if (parts.length === 2) {
    return Math.max(1, Math.round(parts[0] + parts[1] / 60))
  }
  return 15
}

function extractYtInitialData(html: string): any | null {
  const markers = [
    'var ytInitialData = ',
    'window["ytInitialData"] = ',
    'ytInitialData = ',
  ]
  for (const marker of markers) {
    const start = html.indexOf(marker)
    if (start === -1) continue
    const jsonStart = html.indexOf('{', start)
    if (jsonStart === -1) continue
    const endIdx = html.indexOf(';</script>', jsonStart)
    if (endIdx === -1) continue
    try {
      return JSON.parse(html.slice(jsonStart, endIdx))
    } catch {
      continue
    }
  }
  return null
}

function collectObjectsByKey(node: any, key: string, out: any[] = [], depth = 0): any[] {
  if (!node || typeof node !== 'object' || depth > 28 || out.length >= 120) return out
  if (Array.isArray(node)) {
    for (const item of node) collectObjectsByKey(item, key, out, depth + 1)
    return out
  }
  if (Object.prototype.hasOwnProperty.call(node, key)) {
    out.push(node[key])
  }
  for (const val of Object.values(node)) {
    if (val && typeof val === 'object') collectObjectsByKey(val, key, out, depth + 1)
  }
  return out
}

function readYtText(obj: any): string {
  if (!obj) return ''
  if (typeof obj === 'string') return obj
  if (typeof obj.simpleText === 'string') return obj.simpleText
  if (Array.isArray(obj.runs)) return obj.runs.map((r: any) => r?.text || '').join('')
  return ''
}

export async function fetchPlaylistMetadata(playlistUrl: string): Promise<PlaylistMetadata | null> {
  const playlistId = parseYouTubePlaylistId(playlistUrl)
  if (!playlistId) return null

  const normalizedUrl = `https://www.youtube.com/playlist?list=${playlistId}`

  return getOrLoadCached(`yt:playlist:${playlistId}`, PLAYLIST_CACHE_TTL_MS, async () => {
    const apiKey = process.env.YOUTUBE_API_KEY

    // Tier 1: Official YouTube Data API v3
    if (apiKey) {
      try {
        const metaRes = await fetch(
          `https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&id=${encodeURIComponent(playlistId)}&key=${encodeURIComponent(apiKey)}`,
          { signal: AbortSignal.timeout(YT_FETCH_TIMEOUT_MS) }
        )
        if (metaRes.ok) {
          const metaJson: any = await metaRes.json()
          const item = metaJson?.items?.[0]
          if (item) {
            const title = item.snippet?.title || 'YouTube Playlist'
            const channelName = item.snippet?.channelTitle || 'YouTube Creator'
            const lectures: PlaylistLecture[] = []
            let pageToken = ''
            let pageCount = 0

            while (pageCount < 2 && lectures.length < 80) {
              const itemsRes = await fetch(
                `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(playlistId)}${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}&key=${encodeURIComponent(apiKey)}`,
                { signal: AbortSignal.timeout(YT_FETCH_TIMEOUT_MS) }
              )
              if (!itemsRes.ok) break
              const itemsJson: any = await itemsRes.json()
              for (const row of itemsJson?.items || []) {
                const videoId = row?.contentDetails?.videoId || row?.snippet?.resourceId?.videoId
                const videoTitle = row?.snippet?.title || ''
                if (!videoId || videoTitle === 'Deleted video' || videoTitle === 'Private video') continue
                lectures.push({
                  index: lectures.length + 1,
                  videoId,
                  title: videoTitle.slice(0, 140),
                  url: `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`,
                  durationMinutes: 15,
                })
                if (lectures.length >= 80) break
              }
              pageToken = itemsJson?.nextPageToken || ''
              if (!pageToken) break
              pageCount++
            }

            // Enrich exact durations via videos.list (batches of 50)
            for (let i = 0; i < lectures.length; i += 50) {
              const batch = lectures.slice(i, i + 50)
              const ids = batch.map((b) => b.videoId).join(',')
              const durRes = await fetch(
                `https://www.googleapis.com/youtube/v3/videos?part=contentDetails&id=${encodeURIComponent(ids)}&key=${encodeURIComponent(apiKey)}`,
                { signal: AbortSignal.timeout(YT_FETCH_TIMEOUT_MS) }
              )
              if (!durRes.ok) continue
              const durJson: any = await durRes.json()
              const durMap = new Map<string, number>()
              for (const v of durJson?.items || []) {
                if (v?.id && v?.contentDetails?.duration) {
                  durMap.set(v.id, parseIsoDurationMinutes(v.contentDetails.duration))
                }
              }
              for (const lec of batch) {
                if (durMap.has(lec.videoId)) lec.durationMinutes = durMap.get(lec.videoId)!
              }
            }

            if (lectures.length > 0) {
              const totalMinutes = lectures.reduce((sum, l) => sum + l.durationMinutes, 0)
              return {
                playlistId,
                playlistUrl: normalizedUrl,
                title,
                channelName,
                totalVideos: Number(item.contentDetails?.itemCount || lectures.length),
                totalMinutes,
                lectures,
                source: 'youtube-api' as const,
              }
            }
          }
        }
      } catch {
        // Fall through to zero-key public HTML parser
      }
    }

    // Tier 2: Zero-key public playlist page parser
    try {
      const htmlRes = await fetch(normalizedUrl, {
        headers: YT_HEADERS,
        signal: AbortSignal.timeout(YT_FETCH_TIMEOUT_MS),
      })
      if (htmlRes.ok) {
        const html = await htmlRes.text()
        const initial = extractYtInitialData(html)
        if (initial) {
          const title =
            readYtText(initial?.metadata?.playlistMetadataRenderer?.title) ||
            readYtText(initial?.header?.playlistHeaderRenderer?.title) ||
            readYtText(initial?.header?.pageHeaderRenderer?.pageTitle) ||
            'YouTube Playlist'
          const channelName =
            readYtText(initial?.header?.playlistHeaderRenderer?.ownerText) ||
            readYtText(initial?.microformat?.microformatDataRenderer?.siteName) ||
            'YouTube Creator'
          const renderers = collectObjectsByKey(initial, 'playlistVideoRenderer')
          const lectures: PlaylistLecture[] = []
          const seen = new Set<string>()
          for (const r of renderers) {
            const videoId = r?.videoId
            const vTitle = readYtText(r?.title)
            if (!videoId || !vTitle || seen.has(videoId)) continue
            if (vTitle === 'Deleted video' || vTitle === 'Private video') continue
            seen.add(videoId)
            const lenSec = Number(r?.lengthSeconds)
            const durationMinutes =
              Number.isFinite(lenSec) && lenSec > 0
                ? Math.max(1, Math.round(lenSec / 60))
                : parseLengthTextToMinutes(readYtText(r?.lengthText))
            lectures.push({
              index: lectures.length + 1,
              videoId,
              title: vTitle.slice(0, 140),
              url: `https://www.youtube.com/watch?v=${videoId}&list=${playlistId}`,
              durationMinutes,
            })
            if (lectures.length >= 80) break
          }

          if (lectures.length > 0) {
            const totalMinutes = lectures.reduce((sum, l) => sum + l.durationMinutes, 0)
            return {
              playlistId,
              playlistUrl: normalizedUrl,
              title,
              channelName,
              totalVideos: lectures.length,
              totalMinutes,
              lectures,
              source: 'youtube-public' as const,
            }
          }
        }
      }
    } catch {
      // Return null cleanly so caller handles gracefully
    }

    return null
  })
}

async function searchRealYouTubePlaylists(query: string): Promise<Array<{
  playlistId: string
  title: string
  channelName: string
  url: string
  videoCount: number
  source: 'youtube-api' | 'youtube-public'
}>> {
  const cleanQuery = query.trim().slice(0, 120)
  if (!cleanQuery) return []

  return getOrLoadCached(`yt:search:${cleanQuery.toLowerCase()}`, SEARCH_CACHE_TTL_MS, async () => {
    const apiKey = process.env.YOUTUBE_API_KEY

    if (apiKey) {
      try {
        const res = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=playlist&maxResults=4&q=${encodeURIComponent(cleanQuery)}&key=${encodeURIComponent(apiKey)}`,
          { signal: AbortSignal.timeout(YT_FETCH_TIMEOUT_MS) }
        )
        if (res.ok) {
          const json: any = await res.json()
          const ids = (json?.items || []).map((i: any) => i?.id?.playlistId).filter(Boolean)
          const countMap = new Map<string, number>()
          if (ids.length > 0) {
            const detailRes = await fetch(
              `https://www.googleapis.com/youtube/v3/playlists?part=contentDetails&id=${encodeURIComponent(ids.join(','))}&key=${encodeURIComponent(apiKey)}`,
              { signal: AbortSignal.timeout(YT_FETCH_TIMEOUT_MS) }
            )
            if (detailRes.ok) {
              const detailJson: any = await detailRes.json()
              for (const d of detailJson?.items || []) {
                countMap.set(d.id, Number(d?.contentDetails?.itemCount || 20))
              }
            }
          }

          const out = (json?.items || [])
            .map((i: any) => {
              const pid = i?.id?.playlistId
              if (!pid) return null
              return {
                playlistId: pid,
                title: String(i?.snippet?.title || cleanQuery).slice(0, 120),
                channelName: String(i?.snippet?.channelTitle || 'YouTube').slice(0, 60),
                url: `https://www.youtube.com/playlist?list=${pid}`,
                videoCount: countMap.get(pid) || 20,
                source: 'youtube-api' as const,
              }
            })
            .filter(Boolean) as Array<{
            playlistId: string
            title: string
            channelName: string
            url: string
            videoCount: number
            source: 'youtube-api'
          }>
          if (out.length > 0) return out.slice(0, 3)
        }
      } catch {
        // Fall through to zero-key public search parser
      }
    }

    try {
      const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery)}&sp=EgIQAw%253D%253D`
      const htmlRes = await fetch(searchUrl, {
        headers: YT_HEADERS,
        signal: AbortSignal.timeout(YT_FETCH_TIMEOUT_MS),
      })
      if (htmlRes.ok) {
        const html = await htmlRes.text()
        const initial = extractYtInitialData(html)
        if (initial) {
          const results: Array<{
            playlistId: string
            title: string
            channelName: string
            url: string
            videoCount: number
            source: 'youtube-public'
          }> = []
          const seen = new Set<string>()

          const renderers = collectObjectsByKey(initial, 'playlistRenderer')
          for (const r of renderers) {
            const pid = r?.playlistId
            const title = readYtText(r?.title)
            if (!pid || !title || seen.has(pid)) continue
            seen.add(pid)
            const channelName =
              readYtText(r?.longBylineText) ||
              readYtText(r?.shortBylineText) ||
              'YouTube Creator'
            const vcText = String(r?.videoCount || readYtText(r?.videoCountText) || '20').replace(/[^\d]/g, '')
            results.push({
              playlistId: pid,
              title: title.slice(0, 120),
              channelName: channelName.replace(/^by\s+/i, '').slice(0, 60),
              url: `https://www.youtube.com/playlist?list=${pid}`,
              videoCount: Math.max(1, Number(vcText) || 20),
              source: 'youtube-public',
            })
            if (results.length >= 3) break
          }

          if (results.length > 0) return results
        }
      }
    } catch {
      // Return empty cleanly
    }

    return []
  })
}

export async function curatePlaylistsWithReasons(params: {
  queryTitle: string
  kind: 'CUSTOM' | 'UNIVERSITY_EXAM'
  university?: string
  course?: string
  examDate?: string | null
  dailyStudyHours: number
  student: StudentContext
}): Promise<CuratedPlaylistOption[]> {
  const { queryTitle, kind, university, course, examDate, dailyStudyHours } = params
  const preset = kind === 'UNIVERSITY_EXAM' ? findUniversitySubjectPreset(university, queryTitle) : null

  const searchQuery =
    kind === 'UNIVERSITY_EXAM'
      ? `${queryTitle} ${university || ''} ${course || ''} full playlist`.replace(/\s+/g, ' ').trim()
      : `${queryTitle} complete course full playlist`.trim()

  const liveFound = await searchRealYouTubePlaylists(searchQuery)

  const candidates: CuratedPlaylistOption[] = []

  if (liveFound.length > 0) {
    liveFound.slice(0, 3).forEach((item, idx) => {
      const estHrs = Math.max(2, Math.round(item.videoCount * 0.35 * 10) / 10)
      const isShort = item.videoCount <= 12 || /one\s*shot|crash/i.test(item.title)
      const style: CuratedPlaylistOption['style'] = isShort
        ? 'One-Shot Revision'
        : kind === 'UNIVERSITY_EXAM'
          ? 'Full Unit 1–5'
          : 'Hands-On Course'
      candidates.push({
        id: item.playlistId,
        title: item.title,
        channelName: item.channelName,
        url: item.url,
        playlistId: item.playlistId,
        videoCount: item.videoCount,
        estimatedHours: estHrs,
        style,
        bestFor:
          idx === 0
            ? 'Top-matched verified playlist for complete syllabus coverage'
            : isShort
              ? 'Fast-track exam revision & quick recap'
              : 'Alternative teaching style with practical walkthroughs',
        reasons: [
          `Real YouTube playlist (${item.videoCount} videos · ~${estHrs}h total)`,
          isShort ? 'Great when your exam date or deadline is close' : 'Covers concepts in structured lecture order',
          `Fits your ${dailyStudyHours}h/day pace in ~${Math.max(1, Math.ceil(estHrs / Math.max(0.5, dailyStudyHours)))} days`,
        ],
        source: item.source,
      })
    })
  } else if (preset) {
    preset.playlistSearchQueries.slice(0, 3).forEach((pq, idx) => {
      const estHrs = pq.style === 'One-Shot Revision' ? 8 : 18
      candidates.push({
        id: `preset-${preset.id}-${idx}`,
        title: pq.query,
        channelName: pq.channelHint,
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(pq.query)}&sp=EgIQAw%253D%253D`,
        playlistId: null,
        videoCount: pq.style === 'One-Shot Revision' ? 6 : 32,
        estimatedHours: estHrs,
        style: pq.style,
        bestFor: pq.bestFor,
        reasons: [
          pq.bestFor,
          `Widely recommended ${pq.channelHint} series for ${university?.toUpperCase() || 'University'} exams`,
          'Click to open exact YouTube playlist search and paste its link for video-by-video scheduling',
        ],
        source: 'curated-search',
      })
    })
  } else {
    const baselines: Array<{ suffix: string; style: CuratedPlaylistOption['style']; bestFor: string; hrs: number; vids: number }> = [
      {
        suffix: 'complete course full playlist',
        style: kind === 'UNIVERSITY_EXAM' ? 'Full Unit 1–5' : 'Hands-On Course',
        bestFor: 'Comprehensive beginner-to-confident coverage in sequence',
        hrs: 18,
        vids: 30,
      },
      {
        suffix: 'one shot crash course',
        style: 'One-Shot Revision',
        bestFor: 'Rapid overview when short on time or revising before exams',
        hrs: 6,
        vids: 5,
      },
      {
        suffix: 'practical projects interview questions playlist',
        style: 'Hands-On Course',
        bestFor: 'Applied exercises and interview-ready portfolio practice',
        hrs: 12,
        vids: 22,
      },
    ]
    baselines.forEach((b, idx) => {
      const q = `${queryTitle} ${university || ''} ${b.suffix}`.replace(/\s+/g, ' ').trim()
      candidates.push({
        id: `search-${idx}`,
        title: `${queryTitle} — ${b.style}`,
        channelName: 'YouTube Curated Search',
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAw%253D%253D`,
        playlistId: null,
        videoCount: b.vids,
        estimatedHours: b.hrs,
        style: b.style,
        bestFor: b.bestFor,
        reasons: [
          b.bestFor,
          `Estimated ~${b.hrs}h (~${Math.max(1, Math.ceil(b.hrs / Math.max(0.5, dailyStudyHours)))} days at ${dailyStudyHours}h/day)`,
          'Paste your chosen YouTube playlist link below for exact lecture-by-lecture scheduling',
        ],
        source: 'curated-search',
      })
    })
  }

  // Ask LLM to enrich concise honest reasons WITHOUT altering any URL or title
  if (candidates.length > 0 && (process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)) {
    try {
      const examHint = examDate ? `Exam date: ${examDate}.` : 'No hard exam date.'
      const summaryLines = candidates
        .map((c, i) => `${i + 1}. "${c.title}" by ${c.channelName} (${c.videoCount} videos, ~${c.estimatedHours}h, style: ${c.style})`)
        .join('\n')
      const prompt = [
        `Return ONLY a valid JSON array (no markdown fences) with ${candidates.length} objects describing why a student studying "${queryTitle}" (${kind}${university ? `, ${university}` : ''}, ${dailyStudyHours}h/day, ${examHint}) should choose each playlist below:`,
        summaryLines,
        `Each object must be: {"index": 1, "bestFor": "short line", "reasons": ["reason 1", "reason 2"]}`,
        `Do not invent URLs or extra fields.`,
      ].join('\n')

      const aiRes = await runMentorAgent({
        message: prompt,
        mode: 'coach',
        hintFirst: false,
        history: [],
        student: params.student,
      })

      const jsonMatch = aiRes.reply.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        if (Array.isArray(parsed)) {
          for (const row of parsed) {
            const target = candidates[Number(row?.index) - 1]
            if (!target) continue
            if (typeof row?.bestFor === 'string' && row.bestFor.trim()) {
              target.bestFor = row.bestFor.trim().slice(0, 140)
            }
            if (Array.isArray(row?.reasons) && row.reasons.length > 0) {
              target.reasons = row.reasons
                .filter((r: any) => typeof r === 'string' && r.trim())
                .slice(0, 3)
                .map((r: string) => r.trim().slice(0, 140))
            }
          }
        }
      }
    } catch {
      // Deterministic reasons already populated cleanly
    }
  }

  return candidates
}

function buildFallbackUnitOutline(params: {
  title: string
  kind: 'CUSTOM' | 'UNIVERSITY_EXAM'
  university?: string | null
  syllabusText?: string | null
  playlist?: PlaylistMetadata | null
}): GeneratedStageBlueprint[] {
  const { title, kind, university, syllabusText, playlist } = params
  const preset = kind === 'UNIVERSITY_EXAM' ? findUniversitySubjectPreset(university, title) : null

  if (preset && (!syllabusText || syllabusText.trim().length < 20)) {
    return preset.units.map((u, idx) => ({
      stageNumber: u.unitNumber,
      code: `UNIT-0${u.unitNumber}`,
      title: `Unit ${u.unitNumber}: ${u.title}`,
      subtitle: `${university?.toUpperCase() || 'University'} Exam Unit ${u.unitNumber}`,
      topics: u.topics,
      resources: playlist?.lectures?.slice(idx * 4, idx * 4 + 3).map((l) => ({
        type: 'video',
        title: `${l.title} (${l.durationMinutes}m)`,
        url: l.url,
      })) || [{ type: 'search', title: `${title} Unit ${u.unitNumber} playlist`, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${u.title} ${university || ''}`)}` }],
      outcome: `Solve 2-mark definitions, 10-mark derivations & PYQs from Unit ${u.unitNumber}`,
      todayFocus: u.topics[0] || u.title,
      todayDescription: `Master core concepts and exam-style answers for ${u.title}.`,
      estimatedMinutes: 180,
      estimatedHours: 3,
    }))
  }

  if (playlist && playlist.lectures.length >= 4) {
    const numStages = Math.min(5, Math.max(3, Math.ceil(playlist.lectures.length / 6)))
    const chunkSize = Math.ceil(playlist.lectures.length / numStages)
    const stages: GeneratedStageBlueprint[] = []
    for (let i = 0; i < numStages; i++) {
      const chunk = playlist.lectures.slice(i * chunkSize, (i + 1) * chunkSize)
      if (chunk.length === 0) continue
      const mins = chunk.reduce((s, l) => s + l.durationMinutes, 0)
      stages.push({
        stageNumber: i + 1,
        code: kind === 'UNIVERSITY_EXAM' ? `UNIT-0${i + 1}` : `MOD-0${i + 1}`,
        title:
          kind === 'UNIVERSITY_EXAM'
            ? `Unit ${i + 1}: ${chunk[0].title.slice(0, 42)}`
            : `Phase ${i + 1}: ${chunk[0].title.slice(0, 42)}`,
        subtitle: `${chunk.length} lectures · ~${Math.max(1, Math.round(mins / 60 * 10) / 10)}h`,
        topics: chunk.slice(0, 5).map((c) => c.title.slice(0, 56)),
        resources: chunk.slice(0, 4).map((c) => ({
          type: 'video',
          title: `${c.title} (${c.durationMinutes}m)`,
          url: c.url,
        })),
        outcome: `Complete lectures ${chunk[0].index}–${chunk[chunk.length - 1].index} and pass matched practice drills`,
        todayFocus: chunk[0].title.slice(0, 64),
        todayDescription: `Watch and summarize the core takeaways from ${chunk.length} ordered playlist lectures.`,
        estimatedMinutes: Math.max(45, mins),
        estimatedHours: Math.max(1, Math.round((mins / 60) * 10) / 10),
      })
    }
    return stages
  }

  const lines = String(syllabusText || '')
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter((l) => l.length > 4)
    .slice(0, 5)

  const defaultLabels =
    lines.length >= 3
      ? lines
      : [
          `Core Foundations of ${title}`,
          `Essential Tools & Workflows`,
          `Applied Practice & Case Studies`,
          `Intermediate Patterns & Optimization`,
          `Mock Assessment & Capstone Revision`,
        ]

  return defaultLabels.map((label, idx) => ({
    stageNumber: idx + 1,
    code: kind === 'UNIVERSITY_EXAM' ? `UNIT-0${idx + 1}` : `MOD-0${idx + 1}`,
    title: label.slice(0, 64),
    subtitle: kind === 'UNIVERSITY_EXAM' ? `Exam Unit ${idx + 1}` : `Stage ${idx + 1} of ${defaultLabels.length}`,
    topics: [
      `${label.slice(0, 32)} Fundamentals`,
      `Key Frameworks & Examples`,
      `Common Traps & Edge Cases`,
      `Quick Recall Practice`,
    ],
    resources: [
      {
        type: 'search',
        title: `Search YouTube: ${title} — ${label.slice(0, 30)}`,
        url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${label}`)}`,
      },
    ],
    outcome: `Confidently explain and apply ${label.slice(0, 44)}`,
    todayFocus: label.slice(0, 64),
    todayDescription: `Build practical intuition and test your recall with targeted questions.`,
    estimatedMinutes: 150,
    estimatedHours: 2.5,
  }))
}

export async function generateCustomRoadmapAndDailyPlan(params: {
  title: string
  kind: 'CUSTOM' | 'UNIVERSITY_EXAM'
  university?: string | null
  course?: string | null
  semester?: string | null
  syllabusText?: string | null
  examDate?: string | null
  dailyStudyHours: number
  playlist?: PlaylistMetadata | null
  student: StudentContext
}): Promise<{
  stages: GeneratedStageBlueprint[]
  dailyPlan: DailyPlanPayload
}> {
  const { title, kind, university, course, syllabusText, examDate, dailyStudyHours, playlist } = params
  const userDailyMinutes = Math.max(45, Math.min(480, Math.round(dailyStudyHours * 60)))

  // Compute days left until exam date if provided
  let daysAvailable: number | null = null
  if (examDate) {
    const diffMs = new Date(examDate).getTime() - Date.now()
    if (Number.isFinite(diffMs)) {
      daysAvailable = Math.max(1, Math.min(180, Math.ceil(diffMs / (24 * 60 * 60 * 1000))))
    }
  }

  // Stage blueprints (AI-enriched if available, grounded fallback always guaranteed)
  let stages = buildFallbackUnitOutline({ title, kind, university, syllabusText, playlist })

  const hasLlm = Boolean(process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)
  if (hasLlm && (!playlist || syllabusText)) {
    try {
      const lectureContext = playlist
        ? `Playlist "${playlist.title}" (${playlist.lectures.length} lectures): ${playlist.lectures.slice(0, 20).map((l) => l.title).join(' | ')}`
        : syllabusText
          ? `Syllabus:\n${syllabusText.slice(0, 1500)}`
          : `No playlist provided; generate a crisp 5-stage curriculum.`

      const prompt = [
        `Create a structured ${kind === 'UNIVERSITY_EXAM' ? '5-Unit university exam' : '5-stage career skill'} roadmap JSON for: "${title}"${university ? ` at ${university}` : ''}${course ? ` (${course})` : ''}.`,
        lectureContext,
        `Return ONLY a valid JSON array of 4 to 5 objects (no markdown fences):`,
        `[{"stageNumber":1,"title":"...","subtitle":"...","topics":["t1","t2","t3","t4"],"outcome":"...","todayFocus":"...","estimatedHours":3}]`,
      ].join('\n')

      const aiRes = await runMentorAgent({
        message: prompt,
        mode: 'coach',
        hintFirst: false,
        history: [],
        student: params.student,
      })

      const jsonMatch = aiRes.reply.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        if (Array.isArray(parsed) && parsed.length >= 3) {
          stages = parsed.slice(0, 6).map((s: any, idx: number) => ({
            stageNumber: idx + 1,
            code: kind === 'UNIVERSITY_EXAM' ? `UNIT-0${idx + 1}` : `MOD-0${idx + 1}`,
            title: String(s?.title || `Module ${idx + 1}`).slice(0, 72),
            subtitle: String(s?.subtitle || `${kind === 'UNIVERSITY_EXAM' ? 'Unit' : 'Stage'} ${idx + 1}`).slice(0, 64),
            topics: Array.isArray(s?.topics) && s.topics.length > 0
              ? s.topics.slice(0, 5).map((t: any) => String(t).slice(0, 60))
              : [`${title} Topic ${idx + 1}`],
            resources: playlist?.lectures?.slice(idx * 4, idx * 4 + 3).map((l) => ({
              type: 'video',
              title: `${l.title} (${l.durationMinutes}m)`,
              url: l.url,
            })) || [
              {
                type: 'search',
                title: `${title}: ${String(s?.title || '').slice(0, 32)}`,
                url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${s?.title || ''} ${university || ''}`)}`,
              },
            ],
            outcome: String(s?.outcome || `Master key concepts from stage ${idx + 1}`).slice(0, 120),
            todayFocus: String(s?.todayFocus || s?.topics?.[0] || s?.title || title).slice(0, 80),
            todayDescription: `Watch core lessons, complete matched practice, and revise before advancing.`,
            estimatedMinutes: Math.max(60, Math.round((Number(s?.estimatedHours) || 3) * 60)),
            estimatedHours: Math.max(1, Number(s?.estimatedHours) || 3),
          }))
        }
      }
    } catch {
      // Keep clean fallback outline
    }
  }

  // Deterministic Day-by-Day Lecture Packing (Watch ~62% | Practice ~23% | Next-Day Revision ~15%)
  const allLectures: PlaylistLecture[] = playlist?.lectures?.length
    ? playlist.lectures
    : stages.flatMap((s, si) =>
        s.topics.slice(0, 3).map((t, ti) => ({
          index: si * 3 + ti + 1,
          videoId: `topic-${si + 1}-${ti + 1}`,
          title: `${s.title}: ${t}`,
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${t} ${university || ''}`)}`,
          durationMinutes: 25,
        }))
      )

  const totalLectureMinutes = allLectures.reduce((sum, l) => sum + l.durationMinutes, 0)
  const totalRequiredMinutes = Math.round(totalLectureMinutes / 0.62)

  // Determine target watch minutes per day & final revision reserve
  const reservedRevisionDays = daysAvailable && daysAvailable >= 5 ? (daysAvailable >= 10 ? 2 : 1) : 0
  const studyDaysBudget = daysAvailable ? Math.max(1, daysAvailable - reservedRevisionDays) : null

  const recommendedDailyMinutes = studyDaysBudget
    ? Math.max(45, Math.ceil(totalRequiredMinutes / studyDaysBudget))
    : userDailyMinutes

  const paceWarning =
    studyDaysBudget && recommendedDailyMinutes > userDailyMinutes + 20
      ? `Exam is in ${daysAvailable} day${daysAvailable === 1 ? '' : 's'}. To finish with ${reservedRevisionDays} revision day${reservedRevisionDays === 1 ? '' : 's'} to spare, aim for ~${(recommendedDailyMinutes / 60).toFixed(1)}h/day (up from ${dailyStudyHours}h/day) or switch to a One-Shot playlist.`
      : null

  const effectiveDailyMinutes = Math.max(userDailyMinutes, Math.min(480, recommendedDailyMinutes))
  const dailyWatchCap = Math.max(30, Math.round(effectiveDailyMinutes * 0.62))

  const packedLectureDays: PlaylistLecture[][] = []
  let bucket: PlaylistLecture[] = []
  let bucketMins = 0

  for (const lec of allLectures) {
    if (bucket.length > 0 && bucketMins + lec.durationMinutes > dailyWatchCap && packedLectureDays.length < 42) {
      packedLectureDays.push(bucket)
      bucket = []
      bucketMins = 0
    }
    bucket.push(lec)
    bucketMins += lec.durationMinutes
  }
  if (bucket.length > 0) packedLectureDays.push(bucket)

  const days: DailyPlanDay[] = packedLectureDays.map((lecs, idx) => {
    const dayNum = idx + 1
    const watchMinutes = lecs.reduce((sum, l) => sum + l.durationMinutes, 0)
    const practiceMinutes = Math.max(20, Math.round(effectiveDailyMinutes * 0.23))
    const revisionMinutes = dayNum === 1 ? 0 : Math.max(10, Math.round(effectiveDailyMinutes * 0.15))
    const stageIdx = Math.min(stages.length - 1, Math.floor((idx / Math.max(1, packedLectureDays.length)) * stages.length))
    const stageTitle = stages[stageIdx]?.title || title

    const practiceQuestions: DailyPlanPractice[] =
      kind === 'UNIVERSITY_EXAM'
        ? [
            {
              id: `d${dayNum}-q1`,
              title: `2-Mark Short: Define key terms & core intuition from "${lecs[0].title.slice(0, 48)}"`,
              topic: stageTitle,
              kind: 'short-2m',
            },
            {
              id: `d${dayNum}-q2`,
              title: `10-Mark PYQ: Explain architecture/derivation & solve 1 example on ${lecs[lecs.length - 1].title.slice(0, 44)}`,
              topic: stageTitle,
              kind: 'long-10m',
            },
            {
              id: `d${dayNum}-q3`,
              title: `Quick MCQ Check: Contrast 2 trade-offs or rules covered in Day ${dayNum}`,
              topic: stageTitle,
              kind: 'mcq',
            },
          ]
        : [
            {
              id: `d${dayNum}-q1`,
              title: `Hands-On Drill: Apply "${lecs[0].title.slice(0, 48)}" to a mini real-world example`,
              topic: stageTitle,
              kind: 'case',
            },
            {
              id: `d${dayNum}-q2`,
              title: `Recall Check: Summarize 3 actionable takeaways from ${lecs[lecs.length - 1].title.slice(0, 44)}`,
              topic: stageTitle,
              kind: 'mcq',
            },
          ]

    const prevLecs = idx > 0 ? packedLectureDays[idx - 1] : []
    const revisionPrompts =
      idx === 0
        ? []
        : prevLecs.slice(0, 2).map((pl) => `Before starting Day ${dayNum}: recall the core rule & 1 example from "${pl.title.slice(0, 56)}"`)

    return {
      day: dayNum,
      label: `Day ${dayNum}`,
      unitOrStageTitle: stageTitle,
      isRevisionDay: false,
      watchMinutes,
      practiceMinutes,
      revisionMinutes,
      lectures: lecs,
      practiceQuestions,
      revisionPrompts,
    }
  })

  // Append final revision day(s) when exam date leaves room
  for (let r = 0; r < reservedRevisionDays; r++) {
    const revDayNum = days.length + 1
    days.push({
      day: revDayNum,
      label: `Day ${revDayNum} (Final Revision)`,
      unitOrStageTitle: 'Full Syllabus Mock & PYQ Sprint',
      isRevisionDay: true,
      watchMinutes: 0,
      practiceMinutes: Math.round(effectiveDailyMinutes * 0.5),
      revisionMinutes: Math.round(effectiveDailyMinutes * 0.5),
      lectures: [],
      practiceQuestions: [
        {
          id: `d${revDayNum}-rev1`,
          title: `Solve 1 full timed ${university?.toUpperCase() || ''} previous-year paper for ${title}`,
          topic: 'Full Revision',
          kind: kind === 'UNIVERSITY_EXAM' ? 'long-10m' : 'case',
        },
        {
          id: `d${revDayNum}-rev2`,
          title: `Review every weak concept & formula sheet from Day 1–${days.length}`,
          topic: 'Full Revision',
          kind: 'short-2m',
        },
      ],
      revisionPrompts: [
        'Write down the top 5 diagrams / formulas / frameworks from memory without checking notes.',
        'Re-test every topic you marked for review in earlier days.',
      ],
    })
  }

  return {
    stages,
    dailyPlan: {
      kind,
      playlistUrl: playlist?.playlistUrl || null,
      playlistTitle: playlist?.title || null,
      channelName: playlist?.channelName || null,
      totalLectures: allLectures.length,
      totalHours: Math.round((totalLectureMinutes / 60) * 10) / 10,
      examDate: examDate || null,
      daysAvailable,
      dailyTargetMinutes: userDailyMinutes,
      recommendedDailyMinutes,
      paceWarning,
      generatedAt: new Date().toISOString(),
      userPacingFactor: 1.0,
      completedDays: [],
      completedLectureIds: [],
      revisionCompletedDays: [],
      days,
    },
  }
}
