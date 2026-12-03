// Storage Utilities Tests
import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getItem,
  setItem,
  removeItem,
  clearAll,
  STORAGE_KEYS,
  getProfile,
  setProfile,
  getProgress,
  setProgress,
  getSessions,
  setSessions,
} from './storage'

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: vi.fn((key: string) => store[key] || null),
    setItem: vi.fn((key: string, value: string) => { store[key] = value }),
    removeItem: vi.fn((key: string) => { delete store[key] }),
    clear: vi.fn(() => { store = {} }),
  }
})()

Object.defineProperty(window, 'localStorage', { value: localStorageMock })

describe('Storage Utilities', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorageMock.clear()
  })

  describe('getItem', () => {
    it('returns default value when key not found', () => {
      const result = getItem(STORAGE_KEYS.PROFILE, { name: 'default' })
      expect(result).toEqual({ name: 'default' })
    })

    it('returns parsed value when key exists', () => {
      localStorageMock.setItem(STORAGE_KEYS.PROFILE, JSON.stringify({ name: 'stored' }))
      const result = getItem(STORAGE_KEYS.PROFILE, { name: 'default' })
      expect(result).toEqual({ name: 'stored' })
    })

    it('returns default value when JSON is invalid', () => {
      localStorageMock.setItem(STORAGE_KEYS.PROFILE, 'invalid json')
      const result = getItem(STORAGE_KEYS.PROFILE, { name: 'default' })
      expect(result).toEqual({ name: 'default' })
    })

    it('returns default value when type mismatch', () => {
      localStorageMock.setItem(STORAGE_KEYS.PROFILE, JSON.stringify('string instead of object'))
      const result = getItem(STORAGE_KEYS.PROFILE, { name: 'default' })
      expect(result).toEqual({ name: 'default' })
    })
  })

  describe('setItem', () => {
    it('stores value as JSON string', () => {
      setItem(STORAGE_KEYS.PROFILE, { name: 'test' })
      expect(localStorageMock.setItem).toHaveBeenCalledWith(
        STORAGE_KEYS.PROFILE,
        JSON.stringify({ name: 'test' })
      )
    })

    it('handles serialization errors gracefully', () => {
      const circular = { a: 1 }
      circular.a = circular as any
      expect(() => setItem(STORAGE_KEYS.PROFILE, circular)).not.toThrow()
    })
  })

  describe('removeItem', () => {
    it('removes key from localStorage', () => {
      removeItem(STORAGE_KEYS.PROFILE)
      expect(localStorageMock.removeItem).toHaveBeenCalledWith(STORAGE_KEYS.PROFILE)
    })
  })

  describe('clearAll', () => {
    it('removes all storage keys', () => {
      clearAll()
      expect(localStorageMock.removeItem).toHaveBeenCalledTimes(Object.keys(STORAGE_KEYS).length)
    })
  })

  describe('Profile helpers', () => {
    it('getProfile returns null when not set', () => {
      expect(getProfile()).toBeNull()
    })

    it('setProfile and getProfile work together', () => {
      const profile = { id: 'p1', userId: 'u1', degree: 'B.Tech', dailyStudyHours: 2 }
      setProfile(profile)
      expect(getProfile()).toEqual(profile)
    })
  })

  describe('Progress helpers', () => {
    it('getProgress returns null when not set', () => {
      expect(getProgress()).toBeNull()
    })

    it('setProgress and getProgress work together', () => {
      const progress = {
        id: 'pr1',
        userId: 'u1',
        goalId: 'backend-developer',
        completedStages: [],
        overallPercent: 50,
        weeklyHours: 4,
        weeklyTarget: 8,
        streak: 3,
        bestStreak: 5,
        masteredTopics: [],
      }
      setProgress(progress)
      expect(getProgress()).toEqual(progress)
    })
  })

  describe('Sessions helpers', () => {
    it('getSessions returns empty array when not set', () => {
      expect(getSessions()).toEqual([])
    })

    it('setSessions and getSessions work together', () => {
      const sessions = [{ id: '1', userId: 'u1', durationMinutes: 30, completedAt: '2026-01-01T00:00:00.000Z' }]
      setSessions(sessions)
      expect(getSessions()).toEqual(sessions)
    })
  })
})