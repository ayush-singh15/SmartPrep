// SmartPrep Frontend Auth Service
// Handles authentication state, tokens, and user session

import { api, User } from './api'

// ============================================
// STORAGE KEYS
// ============================================

const STORAGE_KEYS = {
  AUTH: 'smartprep_auth',
  USER: 'smartprep_user',
  THEME: 'smartprep_theme',
} as const

// ============================================
// TYPES
// ============================================

export interface AuthSession {
  userId: string
  name: string
  username: string
  email: string
  token: string
  remember: boolean
  loggedInAt: string
}

// ============================================
// AUTH SERVICE
// ============================================

class AuthService {
  private session: AuthSession | null = null
  private user: User | null = null
  private listeners: Set<() => void> = new Set()

  constructor() {
    // Hydrate from localStorage on init
    this.hydrate()
    if (typeof window !== 'undefined') {
      window.addEventListener('smartprep:session-expired', () => {
        if (this.session || this.user) {
          this.clear()
          this.notify()
        }
      })
    }
  }

  private hydrate() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.AUTH)
      if (stored) {
        this.session = JSON.parse(stored)
      }
      const userStored = localStorage.getItem(STORAGE_KEYS.USER)
      if (userStored) {
        this.user = JSON.parse(userStored)
      }
    } catch (e) {
      console.warn('Auth hydration failed:', e)
      this.clear()
    }
  }

  private persist() {
    if (this.session) {
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(this.session))
    } else {
      localStorage.removeItem(STORAGE_KEYS.AUTH)
    }
    if (this.user) {
      localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(this.user))
    } else {
      localStorage.removeItem(STORAGE_KEYS.USER)
    }
  }

  private notify() {
    this.listeners.forEach(cb => cb())
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  getSession(): AuthSession | null {
    return this.session
  }

  getUser(): User | null {
    return this.user
  }

  isAuthenticated(): boolean {
    return !!this.session?.userId
  }

  // ============================================
  // LOGIN
  // ============================================

  private createDevOfflineSession(account: { id: string; name: string; username: string; email: string }): AuthSession {
    this.session = {
      userId: account.id,
      name: account.name,
      username: account.username,
      email: account.email,
      token: 'dev-offline-preview-token',
      remember: true,
      loggedInAt: new Date().toISOString(),
    }
    this.user = {
      id: account.id,
      name: account.name,
      username: account.username,
      email: account.email,
      role: 'STUDENT',
      emailVerified: true,
      createdAt: new Date().toISOString(),
    }
    this.persist()
    this.notify()
    return this.session
  }

  async login(credentials: { identifier: string; password: string; remember?: boolean }): Promise<AuthSession> {
    try {
      const response = await api.login(credentials)

      if (!response.success || !response.data) {
        throw new Error(response.message || response.error || 'Login failed')
      }

      const { user, accessToken } = response.data

      this.session = {
        userId: user.id,
        name: user.name,
        username: user.username,
        email: user.email,
        token: accessToken,
        remember: credentials.remember ?? true,
        loggedInAt: new Date().toISOString(),
      }

      this.user = user
      this.persist()
      this.notify()

      return this.session
    } catch (err) {
      if (import.meta.env.DEV) {
        const idLower = credentials.identifier.trim().toLowerCase()
        const match = DEMO_ACCOUNTS.find(
          (a) => a.username === idLower || a.email === idLower || a.id === idLower
        )
        if (match && credentials.password === DEMO_PASSWORD) {
          console.warn('Local DB unreachable in dev; signing into offline preview session:', err)
          return this.createDevOfflineSession(match)
        }
      }
      throw err
    }
  }

  // ============================================
  // REGISTER
  // ============================================

  async register(data: {
    name: string
    username: string
    email: string
    password: string
    confirmPassword?: string
    goalId?: string
    dailyStudyHours?: number
  }): Promise<AuthSession> {
    const response = await api.register({ ...data, confirmPassword: data.confirmPassword ?? data.password })

    if (!response.success || !response.data) {
      throw new Error(response.message || response.error || 'Registration failed')
    }

    const { user, accessToken } = response.data

    this.session = {
      userId: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      token: accessToken,
      remember: true,
      loggedInAt: new Date().toISOString(),
    }

    this.user = user
    this.persist()
    this.notify()

    return this.session
  }

  // ============================================
  // DEMO LOGIN
  // ============================================

  async demoLogin(demoId: string): Promise<AuthSession> {
    const demoCredentials: Record<string, { identifier: string; password: string }> = {
      'demo-ayush': { identifier: 'ayush', password: 'smartprep123' },
      'demo-priya': { identifier: 'priya', password: 'smartprep123' },
      'demo-fresh': { identifier: 'alex', password: 'smartprep123' },
    }

    const credentials = demoCredentials[demoId]
    if (!credentials) throw new Error('Unknown demo account')

    return this.login({ ...credentials, remember: true })
  }

  // ============================================
  // LOGOUT
  // ============================================

  async logout(): Promise<void> {
    if (this.session?.userId) {
      try {
        await api.logout()
      } catch (e) {
        console.warn('Logout API call failed:', e)
      }
    }

    this.clear()
    this.notify()
  }

  // ============================================
  // REFRESH SESSION
  // ============================================

  async refresh(): Promise<boolean> {
    if (!this.session) return false

    try {
      const response = await api.refreshToken()
      if (response.success && response.data) {
        this.session = { ...this.session, token: response.data.accessToken }
        this.user = response.data.user
        this.persist()
        this.notify()
        return true
      }
    } catch (e) {
      console.warn('Token refresh failed:', e)
    }

    // Refresh failed - clear session
    this.clear()
    this.notify()
    return false
  }

  // ============================================
  // UPDATE USER DATA
  // ============================================

  updateUser(user: Partial<User>): void {
    if (this.user) {
      this.user = { ...this.user, ...user }
      this.persist()
      this.notify()
    }
  }

  setUser(user: User): void {
    this.user = user
    this.persist()
    this.notify()
  }

  // ============================================
  // CLEAR
  // ============================================

  clear(): void {
    this.session = null
    this.user = null
    localStorage.removeItem(STORAGE_KEYS.AUTH)
    localStorage.removeItem(STORAGE_KEYS.USER)
  }

  // ============================================
  // PASSWORD CHANGE
  // ============================================

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    const response = await api.changePassword(currentPassword, newPassword)
    if (!response.success) {
      throw new Error(response.message || response.error || 'Password change failed')
    }
    // Session will be invalidated by backend, clear local
    this.clear()
    this.notify()
  }
}

// Export singleton
export const authService = new AuthService()

// ============================================
// VALIDATION HELPERS
// ============================================

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())
}

export function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())
}

export const DEMO_PASSWORD = 'smartprep123'

export const DEMO_ACCOUNTS = [
  {
    id: 'demo-ayush',
    name: 'Ayush Kumar Singh',
    username: 'ayush',
    email: 'ayush@smartprep.com',
    tagline: 'Backend Track • Java & Spring',
    accent: 'var(--primary)',
    icon: 'dns',
  },
  {
    id: 'demo-priya',
    name: 'Priya Sharma',
    username: 'priya',
    email: 'priya@smartprep.com',
    tagline: 'AI/ML Track • Python & ML',
    accent: 'var(--accent-purple)',
    icon: 'psychology',
  },
  {
    id: 'demo-fresh',
    name: 'Alex Carter',
    username: 'alex',
    email: 'alex@smartprep.com',
    tagline: 'Placement Prep • Fresh Start',
    accent: 'var(--warning)',
    icon: 'rocket_launch',
  },
]
