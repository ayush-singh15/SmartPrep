// SmartPrep Storage Utilities
// localStorage wrapper with type safety and error handling

export const STORAGE_KEYS = {
  PROFILE: 'smartprep_profile',
  PROGRESS: 'smartprep_progress',
  SESSIONS: 'smartprep_sessions',
  ACTIVITY: 'smartprep_activity',
  THEME: 'smartprep_theme',
  AUTH: 'smartprep_auth',
  USER: 'smartprep_user',
  ACCOUNTS: 'smartprep_accounts',
  PRACTICE: 'smartprep_practice',
  ATTEMPTS: 'smartprep_attempts',
  GAMIFICATION: 'smartprep_gamification',
} as const

export type StorageKey = typeof STORAGE_KEYS[keyof typeof STORAGE_KEYS]

export function getItem<T>(key: StorageKey, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return defaultValue
    const parsed = JSON.parse(raw)
    if (defaultValue !== null && typeof defaultValue === 'object' && typeof parsed !== 'object') {
      return defaultValue
    }
    return parsed
  } catch {
    return defaultValue
  }
}

export function setItem<T>(key: StorageKey, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    console.warn('localStorage write failed:', e)
  }
}

export function removeItem(key: StorageKey): void {
  try {
    localStorage.removeItem(key)
  } catch (e) {
    console.warn('localStorage remove failed:', e)
  }
}

export function clearAll(): void {
  Object.values(STORAGE_KEYS).forEach(k => localStorage.removeItem(k))
}

// ============================================
// TYPED STORAGE HELPERS
// ============================================

import { Profile } from '../services/api'
import { Progress } from '../services/api'
import { StudySession } from '../services/api'
import { Activity } from '../services/api'
import { PracticeItem } from '../services/api'
import { PracticeAttempt } from '../services/api'
import { Gamification } from '../services/api'

export function getProfile(): Profile | null {
  return getItem(STORAGE_KEYS.PROFILE, null)
}

export function setProfile(profile: Profile): void {
  setItem(STORAGE_KEYS.PROFILE, profile)
}

export function getProgress(): Progress | null {
  return getItem(STORAGE_KEYS.PROGRESS, null)
}

export function setProgress(progress: Progress): void {
  setItem(STORAGE_KEYS.PROGRESS, progress)
}

export function getSessions(): StudySession[] {
  return getItem(STORAGE_KEYS.SESSIONS, [])
}

export function setSessions(sessions: StudySession[]): void {
  setItem(STORAGE_KEYS.SESSIONS, sessions)
}

export function getActivity(): Activity[] {
  return getItem(STORAGE_KEYS.ACTIVITY, [])
}

export function setActivity(activity: Activity[]): void {
  setItem(STORAGE_KEYS.ACTIVITY, activity)
}

export function getPractice(): PracticeItem[] {
  return getItem(STORAGE_KEYS.PRACTICE, [])
}

export function setPractice(practice: PracticeItem[]): void {
  setItem(STORAGE_KEYS.PRACTICE, practice)
}

export function getAttempts(): PracticeAttempt[] {
  return getItem(STORAGE_KEYS.ATTEMPTS, [])
}

export function setAttempts(attempts: PracticeAttempt[]): void {
  setItem(STORAGE_KEYS.ATTEMPTS, attempts)
}

export function getGamification(): Gamification | null {
  return getItem(STORAGE_KEYS.GAMIFICATION, null)
}

export function setGamification(gamification: Gamification): void {
  setItem(STORAGE_KEYS.GAMIFICATION, gamification)
}

export function getTheme(): 'light' | 'dark' {
  return getItem(STORAGE_KEYS.THEME, 'dark')
}

export function setTheme(theme: 'light' | 'dark'): void {
  setItem(STORAGE_KEYS.THEME, theme)
}

export function getAuth(): { userId: string; token: string } | null {
  return getItem(STORAGE_KEYS.AUTH, null)
}

export function setAuth(auth: { userId: string; token: string }): void {
  setItem(STORAGE_KEYS.AUTH, auth)
}

export function clearAuth(): void {
  removeItem(STORAGE_KEYS.AUTH)
  removeItem(STORAGE_KEYS.USER)
}
