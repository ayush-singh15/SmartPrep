// SmartPrep 80/20 University Exam Rescue Engine (Multi-Subject Crunch Mode)
// Allocates limited days across multiple subjects using Pareto priority weights:
// focuses on the high-yield ~20% of syllabus that typically covers ~45-55 / 70 marks.

import { runMentorAgent, StudentContext } from './mentor-agent.js'
import { findUniversitySubjectPreset } from '../data/universities.js'
import { curatePlaylistsWithReasons } from './playlist-engine.js'

export interface RescueSubjectInput {
  name: string
  priority: 'weak' | 'medium' | 'strong'
}

export interface RescueTopic {
  topic: string
  unit: string
  estMinutes: number
  expectedMarks: number
  questionType: '10-Mark PYQ' | '7-Mark Numerical' | '2-Mark Short'
  subTopics?: string[]
  examTip?: string
}

export interface RescueSubjectPlan {
  name: string
  priority: 'weak' | 'medium' | 'strong'
  allocatedHours: number
  allocatedMinutes: number
  estimatedMarksCoverage: string
  mustDoTopics: RescueTopic[]
  skipForNow: string[]
  recommendedPlaylist: {
    title: string
    channelName: string
    url: string
    estimatedHours: number
  } | null
}

export interface RescueDaySlot {
  day: number
  label: string
  isRevisionDay: boolean
  subjects: Array<{
    name: string
    minutes: number
    focusTopics: string[]
    action: string
  }>
}

export interface ExamRescuePlan {
  university: string
  course: string
  totalDays: number
  dailyStudyHours: number
  totalAvailableHours: number
  targetMarks: number
  maxMarks: number
  reservedRevisionDays: number
  subjects: RescueSubjectPlan[]
  days: RescueDaySlot[]
  generatedAt: string
}

const PRIORITY_WEIGHT: Record<'weak' | 'medium' | 'strong', number> = {
  weak: 1.35,
  medium: 1.0,
  strong: 0.72,
}

function buildFallbackSubjectTopics(
  university: string,
  subjectName: string,
  allocatedMinutes: number
): { mustDoTopics: RescueTopic[]; skipForNow: string[] } {
  const preset = findUniversitySubjectPreset(university, subjectName)
  if (preset && preset.units.length > 0) {
    const picked: RescueTopic[] = []
    const skipped: string[] = []
    const perTopicMin = Math.max(30, Math.round(allocatedMinutes / Math.min(5, preset.units.length)))
    preset.units.forEach((u, idx) => {
      if (u.topics[0]) {
        picked.push({
          topic: u.topics[0],
          unit: `Unit ${u.unitNumber}`,
          estMinutes: Math.min(90, perTopicMin),
          expectedMarks: idx < 3 ? 10 : 7,
          questionType: idx < 2 ? '10-Mark PYQ' : idx < 4 ? '7-Mark Numerical' : '2-Mark Short',
        })
      }
      if (u.topics[u.topics.length - 1] && u.topics.length > 2) {
        skipped.push(`Unit ${u.unitNumber}: ${u.topics[u.topics.length - 1]}`)
      }
    })
    return {
      mustDoTopics: picked.slice(0, 5),
      skipForNow: skipped.slice(0, 3),
    }
  }

  const perTopic = Math.max(35, Math.round(allocatedMinutes / 4))
  return {
    mustDoTopics: [
      { topic: `Most-repeated Unit 1–2 definitions & architecture in ${subjectName}`, unit: 'Unit 1–2', estMinutes: perTopic, expectedMarks: 10, questionType: '10-Mark PYQ' },
      { topic: `Core algorithms / derivations / numericals in ${subjectName}`, unit: 'Unit 3', estMinutes: perTopic, expectedMarks: 14, questionType: '7-Mark Numerical' },
      { topic: `Top comparison tables & diagrams asked every semester`, unit: 'Unit 4', estMinutes: perTopic, expectedMarks: 10, questionType: '10-Mark PYQ' },
      { topic: `High-frequency 2-mark definitions & short notes`, unit: 'Unit 1–5', estMinutes: Math.max(30, Math.round(perTopic * 0.7)), expectedMarks: 14, questionType: '2-Mark Short' },
    ],
    skipForNow: [
      `Long rare historical introductions or obsolete proofs in ${subjectName}`,
      'Low-weight optional edge topics not repeated in the last 3 years of PYQs',
    ],
  }
}

export async function generateExamRescuePlan(params: {
  university: string
  course: string
  totalDays: number
  dailyStudyHours: number
  targetMarks: number
  subjects: RescueSubjectInput[]
  student: StudentContext
}): Promise<ExamRescuePlan> {
  const { university, course, totalDays, dailyStudyHours, targetMarks, subjects, student } = params
  const reservedRevisionDays = totalDays >= 5 ? (totalDays >= 12 ? 2 : 1) : 0
  const studyDays = Math.max(1, totalDays - reservedRevisionDays)
  const totalAvailableHours = Math.round(totalDays * dailyStudyHours * 10) / 10
  const studyHoursPool = studyDays * dailyStudyHours

  const totalWeight = subjects.reduce((sum, s) => sum + (PRIORITY_WEIGHT[s.priority] || 1), 0)

  // Compute subject budgets
  const allocations = subjects.map((s) => {
    const share = (PRIORITY_WEIGHT[s.priority] || 1) / totalWeight
    const hours = Math.max(1.5, Math.round(studyHoursPool * share * 10) / 10)
    return { ...s, allocatedHours: hours, allocatedMinutes: Math.round(hours * 60) }
  })

  // Ask LLM in ONE single fast call to produce 80/20 high-yield topics + skip list for all subjects
  const aiSubjectMap = new Map<string, { mustDoTopics: RescueTopic[]; skipForNow: string[]; coverage: string }>()
  const hasLlm = Boolean(process.env.GROQ_API_KEY || process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY)

  if (hasLlm) {
    try {
      const subjLines = allocations
        .map((a, i) => `${i + 1}. "${a.name}" (priority: ${a.priority}, time budget: ${a.allocatedHours}h)`)
        .join('\n')
      const prompt = [
        `You are an expert ${university} (${course}) semester exam strategist applying the **80/20 Pareto rule**.`,
        `The student has ONLY **${totalDays} days** (${dailyStudyHours}h/day) to score **${targetMarks}/70 marks** across these subjects:`,
        subjLines,
        `For EACH subject, select the **top 4-5 ultra-specific, high-yield exam topics** (NEVER write vague phrases like "Unit 1-2 definitions" — write exact named topics like "Cayley-Hamilton Theorem", "Banker's Algorithm", "AVL Tree Rotations", "BCNF Normalization", "Hasse Diagrams & Lattices", "Booth's Multiplication Algorithm", etc.).`,
        `Include 2-3 exact **subTopics** to learn inside each topic and 1 short **examTip**.`,
        `Also list **2 low-ROI topics to SKIP for now**.`,
        `Return ONLY a valid JSON array (no markdown fences):`,
        `[{"name":"<exact subject name>","coverage":"45-52 / 70","mustDoTopics":[{"topic":"<exact named topic>","unit":"Unit X","estMinutes":60,"expectedMarks":10,"questionType":"10-Mark PYQ","subTopics":["sub 1","sub 2","sub 3"],"examTip":"short scoring tip"}],"skipForNow":["...","..."]}]`,
        `Allowed questionType values: "10-Mark PYQ", "7-Mark Numerical", "2-Mark Short".`,
      ].join('\n')

      const aiRes = await runMentorAgent({
        message: prompt,
        mode: 'coach',
        hintFirst: false,
        history: [],
        student,
      })

      const jsonMatch = aiRes.reply.match(/\[[\s\S]*\]/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        if (Array.isArray(parsed)) {
          for (const row of parsed) {
            const key = String(row?.name || '').trim().toLowerCase()
            if (!key || !Array.isArray(row?.mustDoTopics)) continue
            aiSubjectMap.set(key, {
              coverage: String(row?.coverage || `${Math.max(40, targetMarks - 3)}–${Math.min(62, targetMarks + 5)} / 70`),
              mustDoTopics: row.mustDoTopics.slice(0, 5).map((t: any) => ({
                topic: String(t?.topic || 'High-yield exam topic').slice(0, 90),
                unit: String(t?.unit || 'Core Unit').slice(0, 18),
                estMinutes: Math.max(20, Math.min(180, Number(t?.estMinutes) || 45)),
                expectedMarks: Math.max(2, Math.min(20, Number(t?.expectedMarks) || 10)),
                questionType:
                  t?.questionType === '7-Mark Numerical' || t?.questionType === '2-Mark Short'
                    ? t.questionType
                    : '10-Mark PYQ',
                subTopics: Array.isArray(t?.subTopics)
                  ? t.subTopics.slice(0, 4).map((st: any) => String(st).slice(0, 80))
                  : [],
                examTip: typeof t?.examTip === 'string' ? t.examTip.slice(0, 140) : undefined,
              })),
              skipForNow: Array.isArray(row?.skipForNow)
                ? row.skipForNow.slice(0, 3).map((x: any) => String(x).slice(0, 90))
                : [],
            })
          }
        }
      }
    } catch {
      // Deterministic preset fallback below keeps plan instant & reliable
    }
  }

  // Fetch 1 best fast revision / one-shot playlist per subject in parallel (cached 24h!)
  const subjectPlans: RescueSubjectPlan[] = await Promise.all(
    allocations.map(async (alloc) => {
      const aiHit =
        aiSubjectMap.get(alloc.name.toLowerCase()) ||
        Array.from(aiSubjectMap.entries()).find(([k]) => k.includes(alloc.name.toLowerCase()) || alloc.name.toLowerCase().includes(k))?.[1]

      const fallback = buildFallbackSubjectTopics(university, alloc.name, alloc.allocatedMinutes)
      let playlistInfo: RescueSubjectPlan['recommendedPlaylist'] = null

      try {
        const list = await curatePlaylistsWithReasons({
          queryTitle: `${alloc.name} one shot`,
          kind: 'UNIVERSITY_EXAM',
          university,
          course,
          dailyStudyHours,
          student,
        })
        if (list[0]) {
          playlistInfo = {
            title: list[0].title,
            channelName: list[0].channelName,
            url: list[0].url,
            estimatedHours: list[0].estimatedHours,
          }
        }
      } catch {
        playlistInfo = {
          title: `${alloc.name} One-Shot Exam Revision`,
          channelName: 'YouTube Search',
          url: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${alloc.name} ${university} one shot revision`)}&sp=EgIQAw%253D%253D`,
          estimatedHours: Math.max(2, Math.round(alloc.allocatedHours * 0.7)),
        }
      }

      return {
        name: alloc.name,
        priority: alloc.priority,
        allocatedHours: alloc.allocatedHours,
        allocatedMinutes: alloc.allocatedMinutes,
        estimatedMarksCoverage: aiHit?.coverage || `${Math.max(40, targetMarks - 3)}–${Math.min(58, targetMarks + 4)} / 70`,
        mustDoTopics: aiHit?.mustDoTopics?.length ? aiHit.mustDoTopics : fallback.mustDoTopics,
        skipForNow: aiHit?.skipForNow?.length ? aiHit.skipForNow : fallback.skipForNow,
        recommendedPlaylist: playlistInfo,
      }
    })
  )

  // Pack subjects deterministically into Day 1 .. Day studyDays (up to 2 subjects/day for anti-burnout)
  const dailyMinsCap = Math.round(dailyStudyHours * 60)
  const remainingTopics = subjectPlans.map((sp) => ({
    plan: sp,
    minsLeft: sp.allocatedMinutes,
    topicIdx: 0,
  }))

  const days: RescueDaySlot[] = []
  let cursor = 0

  for (let d = 1; d <= studyDays; d++) {
    let dayMinsRemaining = dailyMinsCap
    const slots: RescueDaySlot['subjects'] = []
    let safety = 0

    while (dayMinsRemaining >= 30 && safety < remainingTopics.length * 2) {
      safety++
      const pick = remainingTopics[cursor % remainingTopics.length]
      cursor++
      if (pick.minsLeft <= 0) continue

      const chunkMins = Math.min(pick.minsLeft, dayMinsRemaining, slots.length === 0 ? Math.max(90, Math.round(dailyMinsCap * 0.6)) : dayMinsRemaining)
      const topicsToCover: string[] = []
      let tSum = 0
      while (pick.topicIdx < pick.plan.mustDoTopics.length && (tSum < chunkMins || topicsToCover.length === 0)) {
        const t = pick.plan.mustDoTopics[pick.topicIdx]
        topicsToCover.push(`${t.unit}: ${t.topic}`)
        tSum += t.estMinutes
        pick.topicIdx++
      }
      if (topicsToCover.length === 0 && pick.plan.mustDoTopics[0]) {
        topicsToCover.push(`PYQ Drill: ${pick.plan.mustDoTopics[0].topic}`)
      }

      slots.push({
        name: pick.plan.name,
        minutes: chunkMins,
        focusTopics: topicsToCover,
        action: `Watch One-Shot + write answers for ${Math.max(1, topicsToCover.length)} high-yield PYQ topic(s)`,
      })
      pick.minsLeft -= chunkMins
      dayMinsRemaining -= chunkMins

      if (slots.length >= 2) break
    }

    if (slots.length === 0) {
      slots.push({
        name: 'All Subjects Buffer',
        minutes: dailyMinsCap,
        focusTopics: ['Catch up on skipped numericals & formula sheet revision'],
        action: 'Revise weak topics and practice 2-mark definitions',
      })
    }

    days.push({
      day: d,
      label: `Day ${d}`,
      isRevisionDay: false,
      subjects: slots,
    })
  }

  // Final revision buffer day(s)
  for (let r = 0; r < reservedRevisionDays; r++) {
    const revDay = days.length + 1
    days.push({
      day: revDay,
      label: `Day ${revDay} (Rapid Revision & PYQs)`,
      isRevisionDay: true,
      subjects: subjectPlans.map((sp) => ({
        name: sp.name,
        minutes: Math.max(30, Math.round(dailyMinsCap / Math.max(1, subjectPlans.length))),
        focusTopics: sp.mustDoTopics.slice(0, 2).map((t) => `${t.unit}: ${t.topic}`),
        action: 'Recall diagrams, formulas & last-3-year repeated 10-mark questions',
      })),
    })
  }

  return {
    university,
    course,
    totalDays,
    dailyStudyHours,
    totalAvailableHours,
    targetMarks,
    maxMarks: 70,
    reservedRevisionDays,
    subjects: subjectPlans,
    days,
    generatedAt: new Date().toISOString(),
  }
}
