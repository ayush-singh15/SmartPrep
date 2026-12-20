// SmartPrep Frontend API Client
// Production-ready API client with proper error handling

const isDev = import.meta.env.DEV
const API_BASE = isDev ? 'http://localhost:5000/api' : '/api'

// ============================================
// TYPES
// ============================================

export interface ApiResponse<T = unknown> {
  success: boolean
  data?: T
  error?: string
  message?: string
  meta?: Record<string, unknown>
}

export interface User {
  id: string
  email: string
  username: string
  name: string
  role: string
  emailVerified: boolean
  createdAt: string
  lastLoginAt?: string
  profile?: Profile
  progress?: Progress
  allTrackProgress?: Progress[]
  gamification?: Gamification
}

export interface Profile {
  id: string
  userId: string
  name?: string
  username?: string
  email?: string
  degree?: string
  branch?: string
  year?: string
  semester?: string
  section?: string
  rollNo?: string
  dailyStudyHours: number
  currentGoalId?: string
  bio?: string
  githubUrl?: string
  linkedinUrl?: string
  leetcodeUrl?: string
}

export interface Progress {
  id: string
  userId: string
  goalId: string
  currentStageId?: string
  completedStages: string[]
  overallPercent: number
  weeklyHours: number
  weeklyTarget: number
  streak: number
  bestStreak: number
  masteredTopics: string[]
  goal?: Goal
  currentStage?: Stage
}

export interface Goal {
  id: string
  title: string
  subtitle: string
  icon: string
  description: string
  duration: string
  stagesCount: number
  difficulty: string
  implemented: boolean
  stages?: Stage[]
  createdByUserId?: string | null
  kind?: 'CAREER' | 'CUSTOM' | 'UNIVERSITY_EXAM' | string
  university?: string | null
  course?: string | null
  examDate?: string | null
  playlistUrl?: string | null
  playlistTitle?: string | null
  dailyPlan?: any | null
}

export interface Stage {
  id: string
  goalId: string
  stageNumber: number
  stage?: number
  code: string
  title: string
  subtitle: string
  topics: string[]
  resources: Resource[]
  outcome: string
  todayFocus?: string
  todayDescription?: string
  estimatedMinutes: number
  estimatedHours?: number
  status?: 'locked' | 'upcoming' | 'current' | 'completed'
  completedTopicCount?: number
  topicCount?: number
}

export interface Resource {
  type: string
  title: string
  url?: string
}

export interface Activity {
  id: string
  userId: string
  text: string
  time: string
  color: string
  metadata?: Record<string, unknown>
  createdAt: string
}

export interface StudySession {
  id: string
  userId: string
  durationMinutes: number
  stageId?: string
  stage?: Stage
  completedAt: string
}

export interface PracticeItem {
  id: string
  userId: string
  title: string
  url?: string
  topic?: string
  source: string
  status: 'TODO' | 'IN_PROGRESS' | 'DONE' | 'ARCHIVED'
  solvedAt?: string
  createdAt: string
  attempts?: PracticeAttempt[]
}

export interface PracticeAttempt {
  id: string
  userId: string
  practiceItemId: string
  title: string
  topic?: string
  answerLength: number
  quality: 'GOOD' | 'NEEDS_DETAIL' | 'POOR'
  feedback?: string
  xpAwarded: boolean
  createdAt: string
}

export interface Gamification {
  id: string
  userId: string
  xp: number
  solvedCount: number
  lastSolvedDate?: string
  streak: number
  bestStreak: number
  badges: string[]
}

export interface WeakArea {
  id: string
  userId: string
  stageId: string
  topic: string
  severity: 'ERROR' | 'WARNING' | 'INFO'
  action: string
  timeEstimate: string
  resolved: boolean
  resolvedAt?: string
}

export interface DiagnosticQuestion {
  id: string
  topic: string
  question: string
  options: { text: string }[]
  explanation: string
}

export interface DiagnosticResult {
  score: number
  total: number
  passed: boolean
  results: Array<{
    questionId: string
    isCorrect: boolean
    correctIndex: number
    explanation: string
  }>
  remainingWeakAreas: WeakArea[]
}

export interface CodeExecutionResult {
  status: 'passed' | 'failed' | 'rejected' | 'ERROR'
  passed: boolean
  message: string
  results: Array<{
    id: number
    status: string
    passed: boolean
    stdout?: string
    stderr?: string
    compileOutput?: string
    time?: number
    memory?: number
  }>
}

export interface AIReply {
  reply: string
  intent: string
  timestamp: string
}

export interface WeeklyStats {
  dailyStats: Array<{
    date: string
    day: string
    minutes: number
    hours: number
    sessions: number
  }>
  totalMinutes: number
  totalHours: number
  targetHours: number
  weeklyPct: number
  streak: number
}

export interface LeaderboardEntry {
  rank: number
  userId: string
  name: string
  handle: string
  goalId: string
  branch: string
  xp: number
  solved: number
  streak: number
  weeklyHours: number
  overallPercent: number
  isCurrentUser: boolean
}

// ============================================
// API CLIENT
// ============================================

class ApiClient {
  private baseUrl: string
  private refreshPromise: Promise<ApiResponse<{ user: User; accessToken: string }>> | null = null

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl
  }

  private getStoredAccessToken(): string | null {
    try {
      const raw = localStorage.getItem('smartprep_auth')
      if (!raw) return null
      const parsed = JSON.parse(raw)
      return typeof parsed?.token === 'string' && parsed.token && parsed.token !== 'dev-offline-preview-token'
        ? parsed.token
        : null
    } catch {
      return null
    }
  }

  private updateStoredAccessToken(accessToken?: string) {
    if (!accessToken) return
    try {
      const raw = localStorage.getItem('smartprep_auth')
      if (!raw) return
      const parsed = JSON.parse(raw)
      localStorage.setItem('smartprep_auth', JSON.stringify({ ...parsed, token: accessToken }))
    } catch {
      // Ignore storage write errors
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    allowRefresh = true,
    timeoutMs = 12000
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`
    const isPublicAnonRequest = options.credentials === 'omit'
    const storedToken = !isPublicAnonRequest && !endpoint.startsWith('/auth/') ? this.getStoredAccessToken() : null

    const { headers: optionHeaders, signal: callerSignal, ...restOptions } = options
    const timeoutController = !callerSignal && typeof AbortController !== 'undefined' ? new AbortController() : null
    const timeoutId = timeoutController ? setTimeout(() => timeoutController.abort(), timeoutMs) : null

    const config: RequestInit = {
      credentials: 'include', // Important for cookies
      ...restOptions,
      ...(callerSignal ? { signal: callerSignal } : timeoutController ? { signal: timeoutController.signal } : {}),
      headers: {
        'Content-Type': 'application/json',
        ...(storedToken ? { Authorization: `Bearer ${storedToken}` } : {}),
        ...optionHeaders,
      },
    }

    try {
      const response = await fetch(url, config)

      // Handle non-JSON responses
      const contentType = response.headers.get('content-type')
      if (!contentType?.includes('application/json')) {
        const text = await response.text()
        throw new Error(`Expected JSON, got: ${text.slice(0, 200)}`)
      }

      const data: ApiResponse<T> = await response.json()

      if (!response.ok) {
        if (response.status === 401 && allowRefresh && !endpoint.startsWith('/auth/')) {
          if (!this.refreshPromise) {
            this.refreshPromise = this.request<{ user: User; accessToken: string }>('/auth/refresh', {
              method: 'POST',
            }, false).then((refreshed) => {
              if (refreshed?.data?.accessToken) {
                this.updateStoredAccessToken(refreshed.data.accessToken)
              }
              return refreshed
            }).finally(() => {
              this.refreshPromise = null
            })
          }
          try {
            await this.refreshPromise
          } catch {
            try {
              localStorage.removeItem('smartprep_auth')
              localStorage.removeItem('smartprep_user')
            } catch {
              // Ignore storage cleanup errors
            }
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('smartprep:session-expired'))
            }
            const sessionErr = new Error('Session expired. Please sign in again.')
            ;(sessionErr as any).status = 401
            ;(sessionErr as any).code = 'SESSION_EXPIRED'
            throw sessionErr
          }
          return this.request<T>(endpoint, options, false, timeoutMs)
        }
        // Create error with status code
        const error = new Error(data.message || data.error || `HTTP ${response.status}`)
        ;(error as any).status = response.status
        ;(error as any).code = data.error
        ;(error as any).details = data.meta
        throw error
      }

      return data
    } catch (error: any) {
      if (error?.name === 'AbortError' && !callerSignal) {
        const timeoutError = new Error('Request timed out. Please check your connection and try again.')
        ;(timeoutError as any).code = 'REQUEST_TIMEOUT'
        console.warn(`[API] ${endpoint} timed out`)
        throw timeoutError
      }
      console.warn(`[API] ${endpoint} failed:`, error)
      throw error
    } finally {
      if (timeoutId) clearTimeout(timeoutId)
    }
  }

  // ============================================
  // AUTH
  // ============================================

  async login(credentials: { identifier: string; password: string; remember?: boolean }) {
    return this.request<{ user: User; accessToken: string; refreshToken?: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    })
  }

  async register(data: {
    name: string
    username: string
    email: string
    password: string
    confirmPassword?: string
    goalId?: string
    dailyStudyHours?: number
  }) {
    return this.request<{ user: User; accessToken: string; refreshToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ ...data, confirmPassword: data.confirmPassword ?? data.password }),
    })
  }

  async logout() {
    return this.request('/auth/logout', { method: 'POST' })
  }

  async refreshToken() {
    return this.request<{ user: User; accessToken: string }>('/auth/refresh', { method: 'POST' })
  }

  async getMe() {
    return this.request<{ user: User }>('/auth/me')
  }

  async forgotPassword(email: string) {
    return this.request('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    })
  }

  async changePassword(currentPassword: string, newPassword: string) {
    return this.request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
  }

  // ============================================
  // PROFILE
  // ============================================

  async getProfile() {
    return this.request<{ user: User }>('/profile')
  }

  async updateProfile(updates: Partial<Profile>) {
    return this.request<{ profile: Profile }>('/profile', {
      method: 'PUT',
      body: JSON.stringify(updates),
    })
  }

  // ============================================
  // BOOTSTRAP & GOALS
  // ============================================

  async getBootstrap() {
    return this.request<{
      goals: Goal[]
      user: User
      progress: Progress | null
      allTrackProgress: Progress[]
      activity: Activity[]
      sessions: StudySession[]
      weakAreas: WeakArea[]
      weeklyHours: number
      practice: PracticeItem[]
      attempts: PracticeAttempt[]
    }>('/bootstrap')
  }

  async getGoals() {
    return this.request<{ goals: Goal[] }>('/goals', { credentials: 'omit' }, false)
  }

  async getGoal(goalId: string) {
    return this.request<{ goal: Goal }>(`/goals/${goalId}`)
  }

  // ============================================
  // CUSTOM GOALS, UNIVERSITY EXAM MODE & PLAYLIST ENGINE
  // ============================================

  async getUniversityPresets() {
    return this.request<{
      universities: any[]
      templates: Array<{ title: string; subtitle: string; icon: string; difficulty: string }>
      youtubeApiConfigured: boolean
    }>('/custom-goals/universities')
  }

  async researchPlaylists(payload: {
    title: string
    kind: 'CUSTOM' | 'UNIVERSITY_EXAM'
    university?: string
    course?: string
    examDate?: string | null
    dailyStudyHours?: number
  }) {
    return this.request<{
      playlists: Array<{
        id: string
        title: string
        channelName: string
        url: string
        playlistId: string | null
        videoCount: number
        estimatedHours: number
        style: string
        bestFor: string
        reasons: string[]
        source: string
      }>
      youtubeApiConfigured: boolean
    }>('/custom-goals/research-playlists', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 30000)
  }

  async inspectPlaylist(playlistUrl: string) {
    return this.request<{
      playlist: {
        playlistId: string
        playlistUrl: string
        title: string
        channelName: string
        totalVideos: number
        totalMinutes: number
        estimatedHours: number
        source: string
        previewLectures: Array<{ index: number; videoId: string; title: string; url: string; durationMinutes: number }>
      }
    }>('/custom-goals/inspect-playlist', {
      method: 'POST',
      body: JSON.stringify({ playlistUrl }),
    }, true, 20000)
  }

  async generateCustomGoal(payload: {
    title: string
    kind: 'CUSTOM' | 'UNIVERSITY_EXAM'
    university?: string | null
    course?: string | null
    semester?: string | null
    syllabusText?: string | null
    examDate?: string | null
    dailyStudyHours?: number
    difficulty?: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'
    playlistUrl?: string | null
    playlistTitle?: string | null
  }) {
    return this.request<{
      goal: Goal
      progress: Progress
      xpAwarded: number
    }>('/custom-goals/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 40000)
  }

  async updateCustomGoalDayProgress(
    goalId: string,
    payload: {
      toggleLectureId?: string
      markRevisionDay?: number
      toggleCompleteDay?: number
      actualMinutesSpent?: number
    }
  ) {
    return this.request<{
      goalId: string
      dailyPlan: any
      overallPercent: number
      xpAwarded: number
    }>(`/custom-goals/${goalId}/day-progress`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    })
  }

  async deleteCustomGoal(goalId: string) {
    return this.request<{ deletedGoalId: string; fallbackGoalId: string }>(`/custom-goals/${goalId}`, {
      method: 'DELETE',
    })
  }

  async generateExamRescue(payload: {
    university: string
    course: string
    totalDays: number
    dailyStudyHours: number
    targetMarks: number
    saveAsGoal?: boolean
    subjects: Array<{ name: string; priority: 'weak' | 'medium' | 'strong' }>
  }) {
    return this.request<{
      rescuePlan: any
      saved?: boolean
      goal?: Goal
      progress?: Progress
      xpAwarded?: number
    }>('/custom-goals/exam-rescue', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 45000)
  }

  async findTopicVideos(payload: { subject: string; topic: string; university?: string }) {
    return this.request<{
      videos: Array<{
        videoId: string | null
        title: string
        channelName: string
        url: string
        durationMinutes: number | null
        source: string
      }>
    }>('/custom-goals/topic-video', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 15000)
  }

  // ============================================
  // ROADMAP
  // ============================================

  async getRoadmap(goalId: string) {
    return this.request<{
      goalId: string
      stages: Stage[]
      masteredTopics: string[]
      currentStageId?: string
      overallPercent: number
    }>(`/roadmap/${goalId}`)
  }

  async selectGoal(goalId: string) {
    return this.request<{
      goalId: string
      currentStageId?: string | null
      progress?: Progress
      allTrackProgress?: Progress[]
    }>('/roadmap/select-goal', {
      method: 'POST',
      body: JSON.stringify({ goalId }),
    })
  }

  async completeStage(stageId: string, score?: number) {
    return this.request<{ progress: Progress; completedStage?: Stage }>('/roadmap/complete-stage', {
      method: 'POST',
      body: JSON.stringify({ stageId, ...(typeof score === 'number' ? { score } : {}) }),
    })
  }

  async toggleTopic(topic: string) {
    return this.request('/roadmap/toggle-topic', {
      method: 'POST',
      body: JSON.stringify({ topic }),
    })
  }

  // ============================================
  // PROGRESS
  // ============================================

  async getProgress() {
    return this.request<{
      progress: Progress
      allTrackProgress?: Progress[]
      activity: Activity[]
      sessions: StudySession[]
      weakAreas: WeakArea[]
      weeklyHours: number
    }>('/progress')
  }

  async logSession(durationMinutes: number, stageId?: string, note?: string) {
    return this.request<{
      progress: Progress
      session: StudySession
      gamification?: Gamification
      xpEarned?: number
    }>('/progress/session', {
      method: 'POST',
      body: JSON.stringify({ durationMinutes, stageId, ...(note ? { note } : {}) }),
    })
  }

  async getWeeklyStats() {
    return this.request<WeeklyStats>('/progress/weekly')
  }

  async getLeaderboard() {
    return this.request<{
      leaderboard: LeaderboardEntry[]
      currentUserRank: number | null
      updatedAt: string
    }>('/progress/leaderboard')
  }

  // ============================================
  // PRACTICE
  // ============================================

  async getPracticeQuestions(params?: { topic?: string; status?: string; limit?: number; offset?: number }) {
    const search = new URLSearchParams()
    if (params?.topic) search.set('topic', params.topic)
    if (params?.status) search.set('status', params.status)
    if (params?.limit) search.set('limit', String(params.limit))
    if (params?.offset) search.set('offset', String(params.offset))
    return this.request<{
      items: PracticeItem[]
      pagination: { total: number; limit: number; offset: number }
    }>(`/practice?${search}`)
  }

  async addPracticeQuestion(question: {
    title: string
    url?: string
    topic?: string
    source?: string
  }) {
    return this.request<{ item: PracticeItem }>('/practice', {
      method: 'POST',
      body: JSON.stringify(question),
    })
  }

  async togglePracticeQuestion(questionId: string) {
    return this.request('/practice/toggle', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    })
  }

  async markPracticeSolved(questionId: string) {
    return this.request('/practice/solve', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    })
  }

  async reviewSolution(data: {
    questionId: string
    title: string
    topic?: string
    solution: string
    language: string
    testCases?: Array<{ id: number; input: string; expected: string }>
  }) {
    return this.request<{
      attempt: PracticeAttempt
      runResult?: CodeExecutionResult | null
      item?: PracticeItem
      quality: 'GOOD' | 'NEEDS_DETAIL' | 'POOR'
      message?: string
    }>('/practice/review', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true, 35000)
  }

  async removePracticeQuestion(questionId: string) {
    return this.request(`/practice/${questionId}`, { method: 'DELETE' })
  }

  async getPracticeTopics() {
    return this.request<{ topics: string[] }>('/practice/topics/list')
  }

  async getWeakTopics() {
    return this.request<{ weakTopics: Array<{ topic: string; count: number }> }>('/practice/weak-topics')
  }

  // ============================================
  // AI KERNEL
  // ============================================

  async getAIStatus() {
    return this.request<{
      configured: boolean
      provider: string
      model: string
      availableProviders?: string[]
    }>('/ai/status')
  }

  async queryAI(message: string) {
    return this.request<AIReply>('/ai/kernel', {
      method: 'POST',
      body: JSON.stringify({ message }),
    }, true, 35000)
  }

  async queryMentor(payload: {
    message: string
    mode?: 'dsa' | 'debug' | 'coach'
    hintFirst?: boolean
    language?: string
    history?: Array<{ role: 'user' | 'assistant'; text: string }>
  }) {
    return this.request<{
      reply: string
      provider: string
      model: string
      mode: string
      interactionId?: string | null
      suggestedPractice?: { title: string; topic: string } | null
    }>('/ai/kernel', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 35000)
  }

  async streamMentor(
    payload: {
      message: string
      mode?: 'dsa' | 'debug' | 'coach'
      hintFirst?: boolean
      language?: string
      history?: Array<{ role: 'user' | 'assistant'; text: string }>
    },
    onDelta: (delta: string) => void
  ): Promise<{
    reply: string
    provider: string
    model: string
    mode: string
    interactionId?: string | null
    suggestedPractice?: { title: string; topic: string } | null
  }> {
    const storedToken = this.getStoredAccessToken()
    const doFetch = (token: string | null) =>
      fetch(`${this.baseUrl}/ai/stream`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      })

    let res = await doFetch(storedToken)
    if (res.status === 401) {
      const refreshed = await this.refreshToken()
      const freshToken = refreshed?.data?.accessToken || null
      if (freshToken) this.updateStoredAccessToken(freshToken)
      res = await doFetch(freshToken)
    }

    if (!res.ok || !res.body) {
      const err = new Error(`Stream HTTP ${res.status}`)
      ;(err as any).status = res.status
      throw err
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    let accumulated = ''
    let finalMeta: any = null

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''
      for (const raw of lines) {
        const line = raw.trim()
        if (!line.startsWith('data:')) continue
        try {
          const parsed = JSON.parse(line.slice(5).trim())
          if (typeof parsed.delta === 'string') {
            accumulated += parsed.delta
            onDelta(parsed.delta)
          }
          if (parsed.done) {
            finalMeta = parsed
          }
        } catch {
          // Ignore malformed chunk
        }
      }
    }

    const cleanAcc = accumulated.replace(/\[PRACTICE_SUGGESTION:[^\]]+\]/gi, '').trim()
    return {
      reply: finalMeta?.reply || cleanAcc,
      provider: finalMeta?.provider || 'groq',
      model: finalMeta?.model || 'stream',
      mode: finalMeta?.mode || payload.mode || 'dsa',
      interactionId: finalMeta?.interactionId || null,
      suggestedPractice: finalMeta?.suggestedPractice || null,
    }
  }

  async runMockInterview(payload: {
    action: 'start' | 'respond' | 'evaluate'
    roundType: 'dsa' | 'system-design' | 'cs-core'
    difficulty: 'Easy' | 'Medium' | 'Hard'
    language?: string
    answer?: string
    history?: Array<{ role: 'user' | 'assistant'; text: string }>
  }) {
    return this.request<{
      reply: string
      provider: string
      model: string
      xpAwarded: number
      scorecard?: {
        overallScore: number
        verdict: string
        breakdown: {
          problemSolving: number
          complexity: number
          edgeCases: number
          communication: number
        }
        strengths: string[]
        improvements: string[]
        recommendedTopic: string
      } | null
    }>('/ai/interview', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 35000)
  }

  async submitAIFeedback(payload: { interactionId: string; feedback: 'HELPFUL' | 'NOT_HELPFUL' }) {
    return this.request<{ id: string; feedback: string }>('/ai/feedback', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  async reviewResume(payload: {
    resumeText: string
    targetRole?: string
    targetCompanyType?: 'startup' | 'faang' | 'backend' | 'campus'
  }) {
    return this.request<{
      atsScore: number
      reply: string
      provider: string
      model: string
      xpAwarded: number
    }>('/ai/resume-review', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 35000)
  }

  async compareCode(payload: {
    problemTitle?: string
    language: 'JavaScript' | 'Python' | 'Java' | 'C++' | 'C'
    userCode: string
  }) {
    return this.request<{
      reply: string
      optimalCode: string
      provider: string
      model: string
    }>('/ai/compare-code', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, true, 35000)
  }

  async getAIPrompts() {
    return this.request<{ prompts: string[] }>('/ai/prompts')
  }

  // ============================================
  // DIAGNOSTIC
  // ============================================

  async getDiagnosticQuiz() {
    return this.request<{ questions: DiagnosticQuestion[] }>('/diagnostic/quiz')
  }

  async submitDiagnosticQuiz(answers: Array<{ questionId: string; selectedIndex: number }>) {
    return this.request<DiagnosticResult>('/diagnostic/submit', {
      method: 'POST',
      body: JSON.stringify({ answers }),
    })
  }

  async getDiagnosticHistory() {
    return this.request<{ attempts: any[] }>('/diagnostic/history')
  }

  // ============================================
  // CODE RUNNER
  // ============================================

  async runCode(data: {
    language: string
    code: string
    testCases?: Array<{ id: number; input: string; expected: string }>
  }) {
    return this.request<CodeExecutionResult>('/code/run', {
      method: 'POST',
      body: JSON.stringify(data),
    }, true, 35000)
  }

  async getCodeHistory(params?: { limit?: number; offset?: number }) {
    const search = new URLSearchParams()
    if (params?.limit) search.set('limit', String(params.limit))
    if (params?.offset) search.set('offset', String(params.offset))
    return this.request<{
      executions: any[]
      pagination: { total: number; limit: number; offset: number }
    }>(`/code/history?${search}`)
  }

  async getSupportedLanguages() {
    return this.request<{ languages: Array<{ id: string; name: string; version: string; extensions: string[] }> }>('/code/languages')
  }

  // ============================================
  // SYSTEM & PUBLIC LIVE PULSE
  // ============================================

  async getPublicPulse() {
    return this.request<{
      studyingNow: number
      activeToday: number
      totalLearners: number
      sessionsThisWeek: number
      hoursThisWeek: number
      problemsSolvedTotal: number
      activeTracks: Array<{ goalId: string; title: string; learners: number }>
      feed: Array<{ id: string; actor: string; track: string; action: string; timeAgo: string; kind: string }>
      updatedAt: string
    }>('/pulse', { credentials: 'omit' }, false)
  }

  async getSystemOverview() {
    return this.request<{
      viewerRole: string
      load: any
      infrastructure: any
      metrics: any
      timestamp: string
    }>('/system/overview')
  }

  async checkHealth() {
    return this.request('/health')
  }

  async getApiDocs() {
    return this.request('/')
  }
}

export const api = new ApiClient(API_BASE)
