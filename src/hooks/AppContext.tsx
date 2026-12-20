// SmartPrep App Context - Production Version
// Global state management with backend sync

import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react'
import { api, User, Profile, Progress, Activity, StudySession, PracticeItem, PracticeAttempt, Gamification, WeakArea, Stage, Goal } from '../services/api'
import { authService, AuthSession } from '../services/auth'
import { getItem, setItem, STORAGE_KEYS } from '../utils/storage'
import { sound } from '../utils/sound'
import { triggerConfetti } from '../utils/confetti'
import { DEFAULT_HERO_THEME, HeroThemeId, isHeroThemeId } from '../data/heroThemes'
import { GOALS as MOCK_GOALS, BACKEND_ROADMAP, OTHER_ROADMAPS } from '../data/mockData'

// ============================================
// TYPES
// ============================================

interface AppContextValue {
  // Auth
  auth: AuthSession | null
  user: User | null
  isAuthenticated: boolean
  login: (credentials: { identifier: string; password: string; remember?: boolean }) => Promise<AuthSession>
  register: (data: { name: string; username: string; email: string; password: string; goalId?: string; dailyStudyHours?: number }) => Promise<AuthSession>
  demoLogin: (demoId: string) => Promise<AuthSession>
  logout: () => Promise<void>
  refreshSession: () => Promise<boolean>

  // Profile
  profile: Profile | null
  updateProfile: (updates: Partial<Profile>) => Promise<void>

  // Progress & Roadmap
  progress: Progress | null
  goals: Goal[]
  selectGoal: (goalId: string) => Promise<void>
  registerCustomGoal: (goal: Goal, nextProgress: Progress) => void
  updateCustomGoalPlan: (goalId: string, dailyPlan: any, overallPercent?: number) => void
  removeCustomGoal: (goalId: string) => Promise<void>
  completeStage: (stageId: string) => Promise<void>
  toggleTopic: (topic: string) => Promise<void>
  getRoadmap: () => Stage[]

  // Sessions & Activity
  sessions: StudySession[]
  activity: Activity[]
  addStudySession: (durationMinutes: number, stageId?: string) => Promise<void>

  // Practice
  practice: PracticeItem[]
  attempts: PracticeAttempt[]
  addPracticeQuestion: (question: { title: string; url?: string; topic?: string; source?: string }) => Promise<void>
  togglePracticeQuestion: (questionId: string) => Promise<void>
  markPracticeSolved: (questionId: string) => Promise<void>
  removePracticeQuestion: (questionId: string) => Promise<void>
  recordPracticeAttempt: (attempt: {
    questionId: string
    title: string
    topic?: string
    answerLength: number
    quality: 'GOOD' | 'NEEDS_DETAIL' | 'POOR'
    feedback?: string
  }) => Promise<void>
  reviewSolution: (data: {
    questionId: string
    title: string
    topic?: string
    solution: string
    language: string
    testCases?: Array<{ id: number; input: string; expected: string }>
  }) => Promise<any>

  // Gamification
  gamification: Gamification | null
  awardPracticeXp: (questionId: string) => Promise<void>

  // Weak Areas
  weakAreas: WeakArea[]

  // Theme & Viewport Mode
  theme: 'light' | 'dark'
  toggleTheme: () => void
  heroTheme: HeroThemeId
  setHeroTheme: (id: HeroThemeId) => void
  fxEnabled: boolean
  toggleFx: () => void
  viewMode: 'auto' | 'mobile' | 'desktop'
  setViewMode: (mode: 'auto' | 'mobile' | 'desktop') => void
  effectiveViewMode: 'mobile' | 'desktop'
  isSmartphoneMode: boolean

  // Backend Status
  backendStatus: 'online' | 'offline' | 'checking'

  // Reset
  resetDemo: () => Promise<void>

  // Loading states
  isLoading: boolean
  error: string | null
}

// ============================================
// DEFAULT VALUES
// ============================================

const DEFAULT_PROFILE: Profile = {
  id: '',
  userId: '',
  degree: 'B.Tech',
  branch: 'CSE',
  year: '2nd Year',
  semester: '3rd Semester',
  section: '2-A',
  rollNo: '2501530100037',
  dailyStudyHours: 2,
  currentGoalId: 'backend-developer',
}

const DEFAULT_PROGRESS: Progress = {
  id: '',
  userId: '',
  goalId: 'backend-developer',
  currentStageId: 'stage-01',
  completedStages: [],
  overallPercent: 0,
  weeklyHours: 0,
  weeklyTarget: 8,
  streak: 0,
  bestStreak: 0,
  masteredTopics: [],
}

const DEFAULT_GAMIFICATION: Gamification = {
  id: '',
  userId: '',
  xp: 0,
  solvedCount: 0,
  streak: 0,
  bestStreak: 0,
  badges: [],
}

// ============================================
// CONTEXT
// ============================================

const AppContext = createContext<AppContextValue | null>(null)

// ============================================
// HELPER FUNCTIONS
// ============================================

function computeProgress(completedStages: string[], roadmap: Stage[]): number {
  const total = roadmap.length
  if (total === 0) return 0
  return Math.round((completedStages.length / total) * 100)
}

function computeCurrentStage(completedStages: string[], roadmap: Stage[]): string | null {
  const stage = roadmap.find(s => !completedStages.includes(s.id))
  return stage ? stage.id : null
}

function getRoadmapWithStatus(
  roadmap: Stage[],
  completedStages: string[],
  currentStageId: string | null
): Stage[] {
  const currentIdx = roadmap.findIndex(s => s.id === currentStageId)
  return roadmap.map((stage, idx) => {
    const stageNum = stage.stageNumber ?? stage.stage ?? idx + 1
    let status: Stage['status'] = 'locked'
    if (completedStages.includes(stage.id)) status = 'completed'
    else if (idx === currentIdx) status = 'current'
    else if (idx === currentIdx + 1) status = 'upcoming'
    return { ...stage, stageNumber: stageNum, stage: stageNum, status }
  })
}

// ============================================
// PROVIDER
// ============================================

interface AppProviderProps {
  children: ReactNode
}

export function AppProvider({ children }: AppProviderProps) {
  // Auth state
  const [auth, setAuth] = useState<AuthSession | null>(() => authService.getSession())
  const [user, setUser] = useState<User | null>(() => authService.getUser())
  const [isAuthenticated, setIsAuthenticated] = useState(() => authService.isAuthenticated())

  // Data state (only hydrate user-specific cached state when an active session exists)
  const [profile, setProfile] = useState<Profile | null>(() => {
    if (!authService.isAuthenticated()) return DEFAULT_PROFILE
    const saved = getItem(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE)
    const session = authService.getSession()
    const storedUser = authService.getUser()
    return {
      ...saved,
      name: saved.name || storedUser?.name || session?.name || '',
      username: saved.username || storedUser?.username || session?.username || '',
      email: saved.email || storedUser?.email || session?.email || '',
    }
  })
  const [progress, setProgress] = useState<Progress | null>(() =>
    authService.isAuthenticated() ? getItem(STORAGE_KEYS.PROGRESS, DEFAULT_PROGRESS) : DEFAULT_PROGRESS
  )
  const [goals, setGoals] = useState<Goal[]>(() => {
    const cached = getItem<Goal[]>('smartprep_goals' as any, [])
    return cached.length > 0 ? cached : (MOCK_GOALS as unknown as Goal[])
  })
  const [sessions, setSessions] = useState<StudySession[]>(() =>
    authService.isAuthenticated() ? getItem(STORAGE_KEYS.SESSIONS, []) : []
  )
  const [activity, setActivity] = useState<Activity[]>(() =>
    authService.isAuthenticated() ? getItem(STORAGE_KEYS.ACTIVITY, []) : []
  )
  const [practice, setPractice] = useState<PracticeItem[]>(() =>
    authService.isAuthenticated() ? getItem(STORAGE_KEYS.PRACTICE, []) : []
  )
  const [attempts, setAttempts] = useState<PracticeAttempt[]>(() =>
    authService.isAuthenticated() ? getItem(STORAGE_KEYS.ATTEMPTS, []) : []
  )
  const [gamification, setGamification] = useState<Gamification | null>(() =>
    authService.isAuthenticated() ? getItem(STORAGE_KEYS.GAMIFICATION, DEFAULT_GAMIFICATION) : DEFAULT_GAMIFICATION
  )
  const [weakAreas, setWeakAreas] = useState<WeakArea[]>([])
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getItem(STORAGE_KEYS.THEME, 'dark'))
  const [heroTheme, setHeroThemeState] = useState<HeroThemeId>(() => {
    const saved = getItem<string>('smartprep_hero_theme' as any, DEFAULT_HERO_THEME)
    return isHeroThemeId(saved) ? saved : DEFAULT_HERO_THEME
  })
  const [fxEnabled, setFxEnabled] = useState<boolean>(() => getItem<boolean>('smartprep_fx_enabled' as any, true))
  const [viewMode, setViewModeState] = useState<'auto' | 'mobile' | 'desktop'>(() => {
    const saved = getItem<string>('smartprep_view_mode' as any, 'auto')
    return saved === 'mobile' || saved === 'desktop' ? saved : 'auto'
  })
  const [viewportIsMobile, setViewportIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  )

  useEffect(() => {
    if (typeof window === 'undefined') return
    const mq = window.matchMedia('(max-width: 767px)')
    const onChange = (e: MediaQueryListEvent) => setViewportIsMobile(e.matches)
    setViewportIsMobile(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const effectiveViewMode: 'mobile' | 'desktop' =
    viewMode === 'mobile' ? 'mobile' : viewMode === 'desktop' ? 'desktop' : (viewportIsMobile ? 'mobile' : 'desktop')
  const isSmartphoneMode = effectiveViewMode === 'mobile'
  const [backendStatus, setBackendStatus] = useState<'online' | 'offline' | 'checking'>('checking')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const syncInFlightRef = useRef<Promise<void> | null>(null)

  const clearLocalUserState = useCallback(() => {
    setProfile(DEFAULT_PROFILE)
    setProgress(DEFAULT_PROGRESS)
    setSessions([])
    setActivity([])
    setPractice([])
    setAttempts([])
    setGamification(DEFAULT_GAMIFICATION)
    setWeakAreas([])
    setItem(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE)
    setItem(STORAGE_KEYS.PROGRESS, DEFAULT_PROGRESS)
    setItem(STORAGE_KEYS.SESSIONS, [])
    setItem(STORAGE_KEYS.ACTIVITY, [])
    setItem(STORAGE_KEYS.PRACTICE, [])
    setItem(STORAGE_KEYS.ATTEMPTS, [])
    setItem(STORAGE_KEYS.GAMIFICATION, DEFAULT_GAMIFICATION)
  }, [])

  const hydrateUserSnapshot = useCallback((apiUser: User | null, session?: AuthSession | null) => {
    if (!apiUser && !session) return
    if (apiUser) setUser(apiUser)
    const mergedProfile: Profile = {
      ...(apiUser?.profile || DEFAULT_PROFILE),
      name: apiUser?.name || session?.name || '',
      username: apiUser?.username || session?.username || '',
      email: apiUser?.email || session?.email || '',
    }
    setProfile(mergedProfile)
    setItem(STORAGE_KEYS.PROFILE, mergedProfile)
    if (apiUser?.progress) {
      setProgress(apiUser.progress)
      setItem(STORAGE_KEYS.PROGRESS, apiUser.progress)
    }
    if (apiUser?.gamification) {
      setGamification(apiUser.gamification)
      setItem(STORAGE_KEYS.GAMIFICATION, apiUser.gamification)
    }
  }, [])

  // Subscribe to auth changes & automatic session expiry cleanup
  useEffect(() => {
    const unsubscribe = authService.subscribe(() => {
      const nextSession = authService.getSession()
      const nextUser = authService.getUser()
      const nextAuthed = authService.isAuthenticated()
      setAuth(nextSession)
      setUser(nextUser)
      setIsAuthenticated(nextAuthed)
      if (!nextAuthed) {
        clearLocalUserState()
      }
    })
    return () => { unsubscribe() }
  }, [clearLocalUserState])

  // Theme effect
  useEffect(() => {
    const html = document.documentElement
    if (theme === 'light') {
      html.classList.add('light')
      html.classList.remove('dark')
    } else {
      html.classList.add('dark')
      html.classList.remove('light')
    }
  }, [theme])

  // Hero theme & interactive FX effect
  useEffect(() => {
    document.documentElement.dataset.hero = heroTheme
  }, [heroTheme])

  const setHeroTheme = useCallback((id: HeroThemeId) => {
    setHeroThemeState(id)
    setItem('smartprep_hero_theme' as any, id)
  }, [])

  const toggleFx = useCallback(() => {
    setFxEnabled((prev) => {
      const next = !prev
      setItem('smartprep_fx_enabled' as any, next)
      return next
    })
  }, [])

  useEffect(() => {
    document.documentElement.dataset.viewMode = viewMode
    document.documentElement.dataset.effectiveView = effectiveViewMode
  }, [viewMode, effectiveViewMode])

  const setViewMode = useCallback((mode: 'auto' | 'mobile' | 'desktop') => {
    setViewModeState(mode)
    setItem('smartprep_view_mode' as any, mode)
  }, [])

  // Single-wave backend sync via /api/bootstrap (eliminates 4-request startup waterfall)
  const syncWithBackend = useCallback(async () => {
    if (!authService.isAuthenticated()) return
    if (syncInFlightRef.current) return syncInFlightRef.current

    const run = (async () => {
      try {
        const bootRes = await api.getBootstrap()
        if (!authService.isAuthenticated()) return

        if (bootRes?.success && bootRes.data) {
          const {
            goals: freshGoals,
            user: apiUser,
            progress: prog,
            sessions: freshSessions,
            activity: freshActivity,
            weakAreas: freshWeak,
            practice: freshPractice,
            attempts: freshAttempts,
          } = bootRes.data

          if (Array.isArray(freshGoals) && freshGoals.length > 0) {
            setGoals(freshGoals)
            setItem('smartprep_goals' as any, freshGoals)
          }

          if (apiUser) {
            const activeSession = authService.getSession()
            const mergedProfile: Profile = {
              ...(apiUser.profile || DEFAULT_PROFILE),
              name: apiUser.name || activeSession?.name || '',
              username: apiUser.username || activeSession?.username || '',
              email: apiUser.email || activeSession?.email || '',
            }
            setProfile(mergedProfile)
            setItem(STORAGE_KEYS.PROFILE, mergedProfile)
            setUser(apiUser)
            if (apiUser.gamification) {
              setGamification(apiUser.gamification)
              setItem(STORAGE_KEYS.GAMIFICATION, apiUser.gamification)
            }
          }

          if (prog) {
            setProgress(prog)
            setItem(STORAGE_KEYS.PROGRESS, prog)
          }
          setSessions(freshSessions || [])
          setItem(STORAGE_KEYS.SESSIONS, freshSessions || [])
          setActivity(freshActivity || [])
          setItem(STORAGE_KEYS.ACTIVITY, freshActivity || [])
          setWeakAreas(freshWeak || [])

          if (Array.isArray(freshPractice)) {
            setPractice(freshPractice)
            setItem(STORAGE_KEYS.PRACTICE, freshPractice)
          }
          if (Array.isArray(freshAttempts)) {
            setAttempts(freshAttempts)
            setItem(STORAGE_KEYS.ATTEMPTS, freshAttempts)
          }
          setBackendStatus('online')
        }
      } catch (err) {
        console.warn('Backend bootstrap sync failed:', err)
        setBackendStatus('offline')
      } finally {
        syncInFlightRef.current = null
      }
    })()

    syncInFlightRef.current = run
    return run
  }, [])

  // Initialize: render cached shell immediately, revalidate in 1 single network call
  useEffect(() => {
    let mounted = true

    async function initialize() {
      setError(null)
      try {
        if (isAuthenticated) {
          await syncWithBackend()
        } else {
          const goalsResponse = await api.getGoals()
          if (goalsResponse.success && goalsResponse.data?.goals?.length) {
            setGoals(goalsResponse.data.goals)
            setItem('smartprep_goals' as any, goalsResponse.data.goals)
          }
          if (mounted) setBackendStatus('online')
        }
      } catch (err) {
        console.warn('Backend unavailable, using cached local data:', err)
        if (mounted) setBackendStatus('offline')
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    initialize()

    return () => { mounted = false }
  }, [isAuthenticated, syncWithBackend])

  // Periodic sync
  useEffect(() => {
    if (!isAuthenticated) return

    const interval = setInterval(() => {
      syncWithBackend()
    }, 5 * 60 * 1000) // Every 5 minutes

    return () => clearInterval(interval)
  }, [isAuthenticated, syncWithBackend])

  // ============================================
  // AUTH ACTIONS
  // ============================================

  const login = useCallback(async (credentials: { identifier: string; password: string; remember?: boolean }) => {
    setError(null)
    try {
      const session = await authService.login(credentials)
      hydrateUserSnapshot(authService.getUser(), session)
      // Hydrate extended progress/practice in the background so Login UI never hangs
      void syncWithBackend()
      return session
    } catch (err: any) {
      setError(err.message || 'Login failed')
      throw err
    }
  }, [hydrateUserSnapshot, syncWithBackend])

  const register = useCallback(async (data: {
    name: string
    username: string
    email: string
    password: string
    goalId?: string
    dailyStudyHours?: number
  }) => {
    setError(null)
    try {
      const session = await authService.register(data)
      hydrateUserSnapshot(authService.getUser(), session)
      void syncWithBackend()
      return session
    } catch (err: any) {
      setError(err.message || 'Registration failed')
      throw err
    }
  }, [hydrateUserSnapshot, syncWithBackend])

  const demoLogin = useCallback(async (demoId: string) => {
    setError(null)
    try {
      const session = await authService.demoLogin(demoId)
      hydrateUserSnapshot(authService.getUser(), session)
      void syncWithBackend()
      return session
    } catch (err: any) {
      setError(err.message || 'Demo login failed')
      throw err
    }
  }, [hydrateUserSnapshot, syncWithBackend])

  const logout = useCallback(async () => {
    await authService.logout()
    clearLocalUserState()
  }, [clearLocalUserState])

  const refreshSession = useCallback(async () => {
    const success = await authService.refresh()
    if (success) await syncWithBackend()
    return success
  }, [])

  // ============================================
  // PROFILE ACTIONS
  // ============================================

  const updateProfile = useCallback(async (updates: Partial<Profile>) => {
    const nextProfile: Profile = { ...(profile || DEFAULT_PROFILE), ...updates }
    setProfile(nextProfile)
    setItem(STORAGE_KEYS.PROFILE, nextProfile)

    try {
      await api.updateProfile(updates)
      // Update user in auth service
      if (user) {
        authService.updateUser({
          ...(updates.name ? { name: updates.name } : {}),
          profile: { ...user.profile, ...updates } as any,
        })
      }
    } catch (err) {
      console.warn('Profile sync failed:', err)
    }
  }, [profile, user])

  // ============================================
  // GOAL & ROADMAP ACTIONS
  // ============================================

  const selectGoal = useCallback(async (goalId: string) => {
    const apiGoal = goals.find(g => g.id === goalId)
    const fallbackGoal = MOCK_GOALS.find((g: any) => g.id === goalId)
    const goalTitle = apiGoal?.title || fallbackGoal?.title || goalId
    const fallbackStages = goalId === 'backend-developer'
      ? BACKEND_ROADMAP
      : ((OTHER_ROADMAPS as Record<string, any>)[goalId] || [])
    const firstStageId = apiGoal?.stages?.[0]?.id || fallbackStages?.[0]?.id || 'stage-01'

    sound.playPop()

    // Apply immediately to local state & storage so Dashboard, Roadmap, Navbar, and Practice update at once
    const newProgress: Progress = {
      ...(progress || DEFAULT_PROGRESS),
      goalId,
      currentStageId: firstStageId,
      completedStages: [],
      overallPercent: 0,
      masteredTopics: [],
    }
    setProgress(newProgress)
    setItem(STORAGE_KEYS.PROGRESS, newProgress)

    const nextProfile: Profile = { ...(profile || DEFAULT_PROFILE), currentGoalId: goalId }
    setProfile(nextProfile)
    setItem(STORAGE_KEYS.PROFILE, nextProfile)

    const newActivity: Activity = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      text: `Switched Career Goal: ${goalTitle}`,
      time: 'Just now',
      color: 'primary',
      createdAt: new Date().toISOString(),
    }
    setActivity(prev => {
      const next = [newActivity, ...prev].slice(0, 10)
      setItem(STORAGE_KEYS.ACTIVITY, next)
      return next
    })

    // Sync to Neon backend in the background
    try {
      await api.selectGoal(goalId)
      await api.updateProfile({ currentGoalId: goalId })
      if (user) {
        authService.updateUser({ profile: { ...user.profile, currentGoalId: goalId } as any })
      }
    } catch (err) {
      console.warn('Goal selection backend sync failed (local state applied):', err)
    }
  }, [goals, progress, profile, auth, user])

  const registerCustomGoal = useCallback((goal: Goal, nextProgress: Progress) => {
    setGoals(prev => {
      const next = [goal, ...prev.filter(g => g.id !== goal.id)]
      setItem('smartprep_goals' as any, next)
      return next
    })
    setProgress(nextProgress)
    setItem(STORAGE_KEYS.PROGRESS, nextProgress)
    setProfile(prev => {
      const next: Profile = { ...(prev || DEFAULT_PROFILE), currentGoalId: goal.id }
      setItem(STORAGE_KEYS.PROFILE, next)
      return next
    })
    const newActivity: Activity = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      text: `Created ${goal.kind === 'UNIVERSITY_EXAM' ? 'Exam' : 'Custom'} Roadmap: ${goal.title}`,
      time: 'Just now',
      color: 'primary',
      createdAt: new Date().toISOString(),
    }
    setActivity(prev => {
      const next = [newActivity, ...prev].slice(0, 10)
      setItem(STORAGE_KEYS.ACTIVITY, next)
      return next
    })
  }, [auth])

  const updateCustomGoalPlan = useCallback((goalId: string, dailyPlan: any, overallPercent?: number) => {
    setGoals(prev => {
      const next = prev.map(g => (g.id === goalId ? { ...g, dailyPlan } : g))
      setItem('smartprep_goals' as any, next)
      return next
    })
    if (typeof overallPercent === 'number') {
      setProgress(prev => {
        if (!prev || prev.goalId !== goalId) return prev
        const next = { ...prev, overallPercent }
        setItem(STORAGE_KEYS.PROGRESS, next)
        return next
      })
    }
  }, [])

  const removeCustomGoal = useCallback(async (goalId: string) => {
    await api.deleteCustomGoal(goalId)
    setGoals(prev => {
      const next = prev.filter(g => g.id !== goalId)
      setItem('smartprep_goals' as any, next)
      return next
    })
    if (progress?.goalId === goalId) {
      await selectGoal('backend-developer')
    }
  }, [progress, selectGoal])

  const completeStage = useCallback(async (stageId: string) => {
    if (!progress || progress.completedStages?.includes(stageId)) return

    sound.playFanfare()
    triggerConfetti()

    try {
      const response = await api.completeStage(stageId)
      if (response.success && response.data) {
        setProgress(response.data.progress)
        setItem(STORAGE_KEYS.PROGRESS, response.data.progress)

        // Update activity
        const completedStage = response.data.completedStage
        const newActivity: Activity = {
          id: Date.now().toString(),
          userId: auth?.userId || '',
          text: `Stage Verified: ${completedStage?.title || stageId}`,
          time: 'Just now',
          color: 'tertiary',
          createdAt: new Date().toISOString(),
        }
        setActivity(prev => [newActivity, ...prev].slice(0, 10))
        setItem(STORAGE_KEYS.ACTIVITY, [newActivity, ...activity].slice(0, 10))
      }
    } catch (err) {
      console.warn('Stage completion sync failed, using local fallback:', err)

      // Local fallback
      const completedStages = [...(progress.completedStages || []), stageId]
      const roadmap = goals.find(g => g.id === progress.goalId)?.stages || []
      const currentStage = computeCurrentStage(completedStages, roadmap)
      const overallPercent = computeProgress(completedStages, roadmap)

      const newProgress: Progress = { ...progress, completedStages, currentStageId: currentStage ?? undefined, overallPercent }
      setProgress(newProgress)
      setItem(STORAGE_KEYS.PROGRESS, newProgress)

      // Auto-master topics
      const stageData = roadmap.find(s => s.id === stageId)
      if (stageData) {
        const mastered = Array.from(new Set([...(progress.masteredTopics || []), ...stageData.topics]))
        setProgress(p => p ? { ...p, masteredTopics: mastered } : newProgress)
        setItem(STORAGE_KEYS.PROGRESS, { ...newProgress, masteredTopics: mastered })
      }

      const newActivity: Activity = {
        id: Date.now().toString(),
        userId: auth?.userId || '',
        text: `Stage Verified: ${stageData?.title || stageId}`,
        time: 'Just now',
        color: 'tertiary',
        createdAt: new Date().toISOString(),
      }
      setActivity(prev => [newActivity, ...prev].slice(0, 10))
      setItem(STORAGE_KEYS.ACTIVITY, [newActivity, ...activity].slice(0, 10))
    }
  }, [progress, goals, auth, activity])

  const toggleTopic = useCallback(async (topic: string) => {
    if (!progress) return

    const mastered = progress.masteredTopics || []
    const nextMastered = mastered.includes(topic)
      ? mastered.filter(t => t !== topic)
      : [...mastered, topic]

    const nextProgress = { ...progress, masteredTopics: nextMastered }
    setProgress(nextProgress)
    setItem(STORAGE_KEYS.PROGRESS, nextProgress)

    try {
      await api.toggleTopic(topic)
    } catch (err) {
      console.warn('Topic toggle sync failed:', err)
    }
  }, [progress])

  const getRoadmap = useCallback(() => {
    const goalId = progress?.goalId || 'backend-developer'
    const goal = goals.find(g => g.id === goalId)
    const fallbackStages = goalId === 'backend-developer'
      ? BACKEND_ROADMAP
      : ((OTHER_ROADMAPS as Record<string, any>)[goalId] || [])
    const roadmap = (goal?.stages && goal.stages.length > 0 ? goal.stages : fallbackStages) as Stage[]
    return getRoadmapWithStatus(roadmap, progress?.completedStages || [], progress?.currentStageId || null)
  }, [progress, goals])

  // ============================================
  // STUDY SESSIONS
  // ============================================

  const addStudySession = useCallback(async (durationMinutes: number, stageId?: string) => {
    if (!progress) return

    sound.playPop()

    const hours = durationMinutes / 60
    const newSession: StudySession = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      durationMinutes,
      stageId: stageId || progress.currentStageId,
      completedAt: new Date().toISOString(),
    }

    setSessions(prev => [newSession, ...prev].slice(0, 50))
    setItem(STORAGE_KEYS.SESSIONS, [newSession, ...sessions].slice(0, 50))

    const newWeeklyHours = Math.round(((progress.weeklyHours || 0) + hours) * 10) / 10
    const newProgress = { ...progress, weeklyHours: newWeeklyHours }
    setProgress(newProgress)
    setItem(STORAGE_KEYS.PROGRESS, newProgress)

    const newActivity: Activity = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      text: `Focus Session: ${durationMinutes} min logged`,
      time: new Date().toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
      color: 'primary',
      createdAt: new Date().toISOString(),
    }
    setActivity(prev => [newActivity, ...prev].slice(0, 10))
    setItem(STORAGE_KEYS.ACTIVITY, [newActivity, ...activity].slice(0, 10))

    try {
      await api.logSession(durationMinutes, stageId)
    } catch (err) {
      console.warn('Session sync failed:', err)
    }
  }, [progress, auth, sessions, activity])

  // ============================================
  // PRACTICE ACTIONS
  // ============================================

  const addPracticeQuestion = useCallback(async (question: { title: string; url?: string; topic?: string; source?: string }) => {
    const item: PracticeItem = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      title: question.title.trim(),
      url: question.url?.trim() || '',
      topic: question.topic?.trim() || 'General practice',
      source: question.source?.trim() || 'Personal list',
      status: 'TODO',
      createdAt: new Date().toISOString(),
    }

    setPractice(prev => [item, ...prev].slice(0, 100))
    setItem(STORAGE_KEYS.PRACTICE, [item, ...practice].slice(0, 100))

    try {
      await api.addPracticeQuestion(question)
    } catch (err) {
      console.warn('Practice add sync failed:', err)
    }
  }, [auth, practice])

  const togglePracticeQuestion = useCallback(async (questionId: string) => {
    const item = practice.find(q => q.id === questionId)
    if (!item) return

    const newStatus: PracticeItem['status'] = item.status === 'DONE' ? 'TODO' : 'DONE'
    const solvedAt = newStatus === 'DONE' ? new Date().toISOString() : undefined

    const updated = practice.map(q =>
      q.id === questionId ? { ...q, status: newStatus, solvedAt } : q
    )
    setPractice(updated)
    setItem(STORAGE_KEYS.PRACTICE, updated)

    const newActivity: Activity = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      text: newStatus === 'DONE' ? `Solved: ${item.title}` : `Reopened: ${item.title}`,
      time: 'Just now',
      color: newStatus === 'DONE' ? 'tertiary' : 'primary',
      createdAt: new Date().toISOString(),
    }
    setActivity(prev => [newActivity, ...prev].slice(0, 10))
    setItem(STORAGE_KEYS.ACTIVITY, [newActivity, ...activity].slice(0, 10))

    try {
      await api.togglePracticeQuestion(questionId)
    } catch (err) {
      console.warn('Practice toggle sync failed:', err)
    }
  }, [practice, auth, activity])

  const markPracticeSolved = useCallback(async (questionId: string) => {
    const item = practice.find(q => q.id === questionId)
    if (!item) return

    const updated = practice.map(q =>
      q.id === questionId ? { ...q, status: 'DONE' as const, solvedAt: q.solvedAt || new Date().toISOString() } : q
    )
    setPractice(updated)
    setItem(STORAGE_KEYS.PRACTICE, updated)

    // Award XP
    await awardPracticeXp(questionId)

    const newActivity: Activity = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      text: `Solved: ${item.title}`,
      time: 'Just now',
      color: 'tertiary',
      createdAt: new Date().toISOString(),
    }
    setActivity(prev => [newActivity, ...prev].slice(0, 10))
    setItem(STORAGE_KEYS.ACTIVITY, [newActivity, ...activity].slice(0, 10))

    try {
      await api.markPracticeSolved(questionId)
    } catch (err) {
      console.warn('Practice solve sync failed:', err)
    }
  }, [practice, auth, activity])

  const removePracticeQuestion = useCallback(async (questionId: string) => {
    const updated = practice.filter(q => q.id !== questionId)
    setPractice(updated)
    setItem(STORAGE_KEYS.PRACTICE, updated)

    try {
      await api.removePracticeQuestion(questionId)
    } catch (err) {
      console.warn('Practice remove sync failed:', err)
    }
  }, [practice])

  const recordPracticeAttempt = useCallback(async (attempt: {
    questionId: string
    title: string
    topic?: string
    answerLength: number
    quality: 'GOOD' | 'NEEDS_DETAIL' | 'POOR'
    feedback?: string
  }) => {
    const item: PracticeAttempt = {
      id: Date.now().toString(),
      userId: auth?.userId || '',
      practiceItemId: attempt.questionId,
      title: attempt.title,
      topic: attempt.topic,
      answerLength: attempt.answerLength,
      quality: attempt.quality,
      feedback: attempt.feedback,
      xpAwarded: attempt.quality === 'GOOD',
      createdAt: new Date().toISOString(),
    }

    setAttempts(prev => [item, ...prev].slice(0, 100))
    setItem(STORAGE_KEYS.ATTEMPTS, [item, ...attempts].slice(0, 100))
  }, [auth, attempts])

  const reviewSolution = useCallback(async (data: {
    questionId: string
    title: string
    topic?: string
    solution: string
    language: string
    testCases?: Array<{ id: number; input: string; expected: string }>
  }) => {
    try {
      const response = await api.reviewSolution(data)
      return response.data
    } catch (err) {
      console.warn('Solution review failed:', err)
      throw err
    }
  }, [])

  // ============================================
  // GAMIFICATION
  // ============================================

  const awardPracticeXp = useCallback(async (questionId: string) => {
    if (!gamification) return

    const alreadyAwarded = attempts.some(a => a.practiceItemId === questionId && a.xpAwarded)
    if (alreadyAwarded) return

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)

    const lastSolved = gamification.lastSolvedDate ? new Date(gamification.lastSolvedDate) : null
    let nextStreak = gamification.streak

    if (lastSolved) {
      lastSolved.setHours(0, 0, 0, 0)
      if (lastSolved.getTime() === yesterday.getTime()) {
        nextStreak = gamification.streak + 1
      } else if (lastSolved.getTime() !== today.getTime()) {
        nextStreak = 1
      }
    } else {
      nextStreak = 1
    }

    const solvedCount = gamification.solvedCount + 1
    const newXp = gamification.xp + 40

    const badgeRules = [
      { id: 'first-solve', condition: solvedCount >= 1 },
      { id: 'ten-solves', condition: solvedCount >= 10 },
      { id: 'fifty-solves', condition: solvedCount >= 50 },
      { id: 'seven-day-streak', condition: nextStreak >= 7 },
      { id: 'thirty-day-streak', condition: nextStreak >= 30 },
    ]

    const newBadges = badgeRules
      .filter(b => b.condition && !gamification.badges.includes(b.id))
      .map(b => b.id)

    const next = {
      ...gamification,
      xp: newXp,
      solvedCount,
      lastSolvedDate: today.toISOString(),
      streak: nextStreak,
      bestStreak: Math.max(gamification.bestStreak, nextStreak),
      badges: [...gamification.badges, ...newBadges],
    }

    setGamification(next)
    setItem(STORAGE_KEYS.GAMIFICATION, next)
  }, [gamification, attempts])

  // ============================================
  // THEME
  // ============================================

  const toggleTheme = useCallback(() => {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    setItem(STORAGE_KEYS.THEME, next)
  }, [theme])

  // ============================================
  // RESET
  // ============================================

  const resetDemo = useCallback(async () => {
    const keep: string[] = [STORAGE_KEYS.AUTH, STORAGE_KEYS.USER, STORAGE_KEYS.THEME]
    Object.values(STORAGE_KEYS).filter(k => !keep.includes(k)).forEach(k => localStorage.removeItem(k))

    setProfile(DEFAULT_PROFILE)
    setProgress(DEFAULT_PROGRESS)
    setSessions([])
    setActivity([])
    setPractice([])
    setAttempts([])
    setGamification(DEFAULT_GAMIFICATION)
    setWeakAreas([])

    setItem(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE)
    setItem(STORAGE_KEYS.PROGRESS, DEFAULT_PROGRESS)
    setItem(STORAGE_KEYS.SESSIONS, [])
    setItem(STORAGE_KEYS.ACTIVITY, [])
    setItem(STORAGE_KEYS.PRACTICE, [])
    setItem(STORAGE_KEYS.ATTEMPTS, [])
    setItem(STORAGE_KEYS.GAMIFICATION, DEFAULT_GAMIFICATION)

    try {
      if (isAuthenticated) await api.checkHealth() // Just to check if backend allows reset
    } catch {
      // Local reset complete
    }
  }, [isAuthenticated])

  // ============================================
  // RENDER
  // ============================================

  const contextValue = useMemo<AppContextValue>(() => ({
    // Auth
    auth,
    user,
    isAuthenticated,
    login,
    register,
    demoLogin,
    logout,
    refreshSession,

    // Profile
    profile,
    updateProfile,

    // Progress & Roadmap
    progress,
    goals,
    selectGoal,
    registerCustomGoal,
    updateCustomGoalPlan,
    removeCustomGoal,
    completeStage,
    toggleTopic,
    getRoadmap,

    // Sessions & Activity
    sessions,
    activity,
    addStudySession,

    // Practice
    practice,
    attempts,
    addPracticeQuestion,
    togglePracticeQuestion,
    markPracticeSolved,
    removePracticeQuestion,
    recordPracticeAttempt,
    reviewSolution,

    // Gamification
    gamification,
    awardPracticeXp,

    // Weak Areas
    weakAreas,

    // Theme
    theme,
    toggleTheme,
    heroTheme,
    setHeroTheme,
    fxEnabled,
    toggleFx,
    viewMode,
    setViewMode,
    effectiveViewMode,
    isSmartphoneMode,

    // Backend
    backendStatus,

    // Reset
    resetDemo,

    // Loading
    isLoading,
    error,
  }), [
    auth, user, isAuthenticated, login, register, demoLogin, logout, refreshSession,
    profile, updateProfile, progress, goals, selectGoal, registerCustomGoal, updateCustomGoalPlan, removeCustomGoal, completeStage, toggleTopic, getRoadmap,
    sessions, activity, addStudySession,
    practice, attempts, addPracticeQuestion, togglePracticeQuestion, markPracticeSolved, removePracticeQuestion, recordPracticeAttempt, reviewSolution,
    gamification, awardPracticeXp, weakAreas,
    theme, toggleTheme, heroTheme, setHeroTheme, fxEnabled, toggleFx, viewMode, setViewMode, effectiveViewMode, isSmartphoneMode,
    backendStatus, resetDemo, isLoading, error,
  ])

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}
