// SmartPrep Request Validators
// Zod schemas for all API endpoints

import { z } from 'zod'

// ============================================
// COMMON SCHEMAS
// ============================================

export const emailSchema = z.string().email('Invalid email address').toLowerCase().trim()
export const usernameSchema = z.string().min(3, 'Username must be at least 3 characters').max(30, 'Username must be at most 30 characters').regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, underscore, dot, and dash').toLowerCase().trim()
export const passwordSchema = z.string().min(6, 'Password must be at least 6 characters').max(128, 'Password too long')
export const nameSchema = z.string().min(2, 'Name must be at least 2 characters').max(100, 'Name too long').trim()
export const safeHttpUrlSchema = z
  .string()
  .trim()
  .url('Invalid URL')
  .refine((value) => /^https?:\/\//i.test(value), 'URL must use http:// or https://')

export const SUPPORTED_CODE_LANGUAGES = ['JavaScript', 'Python', 'Java', 'C++', 'C'] as const

// ============================================
// AUTH SCHEMAS
// ============================================

export const loginSchema = z.object({
  identifier: z.string().min(1, 'Email or username is required').trim(),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().optional(),
})

export const registerSchema = z.object({
  name: nameSchema,
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  goalId: z.string().optional(),
  dailyStudyHours: z.number().int().min(1).max(12).optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).optional(),
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})

// ============================================
// PROFILE SCHEMAS
// ============================================

export const updateProfileSchema = z.object({
  name: nameSchema.optional(),
  degree: z.string().max(50).optional(),
  branch: z.string().max(50).optional(),
  year: z.string().max(20).optional(),
  semester: z.string().max(20).optional(),
  section: z.string().max(10).optional(),
  rollNo: z.string().max(30).optional(),
  dailyStudyHours: z.number().int().min(1).max(12).optional(),
  currentGoalId: z.string().optional(),
  bio: z.string().max(500).optional(),
  githubUrl: safeHttpUrlSchema.optional().or(z.literal('')),
  linkedinUrl: safeHttpUrlSchema.optional().or(z.literal('')),
  leetcodeUrl: safeHttpUrlSchema.optional().or(z.literal('')),
})

// ============================================
// GOAL & ROADMAP SCHEMAS
// ============================================

export const selectGoalSchema = z.object({
  goalId: z.string().min(1, 'Goal ID is required'),
})

export const completeStageSchema = z.object({
  stageId: z.string().min(1, 'Stage ID is required'),
  score: z.number().int().min(0).max(100).optional(),
})

export const toggleTopicSchema = z.object({
  topic: z.string().min(1, 'Topic is required'),
})

export const getRoadmapSchema = z.object({
  goalId: z.string().optional(),
})

// ============================================
// PROGRESS SCHEMAS
// ============================================

export const logSessionSchema = z.object({
  durationMinutes: z.number().int().min(1, 'Duration must be at least 1 minute').max(480, 'Duration cannot exceed 8 hours'),
  stageId: z.string().optional(),
  note: z.string().trim().max(240, 'Session note too long').optional(),
})

export const getProgressSchema = z.object({
  userId: z.string().optional(), // Admin only
})

// ============================================
// PRACTICE SCHEMAS
// ============================================

export const addPracticeQuestionSchema = z.object({
  title: z.string().min(1, 'Question title is required').max(200, 'Title too long').trim(),
  url: safeHttpUrlSchema.optional().or(z.literal('')),
  topic: z.string().max(100).optional(),
  source: z.string().max(50).optional(),
})

export const updatePracticeQuestionSchema = z.object({
  id: z.string().min(1, 'Question ID is required'),
  title: z.string().min(1).max(200).optional(),
  url: safeHttpUrlSchema.optional().or(z.literal('')),
  topic: z.string().max(100).optional(),
  source: z.string().max(50).optional(),
  status: z.enum(['TODO', 'IN_PROGRESS', 'DONE', 'ARCHIVED']).optional(),
})

export const togglePracticeQuestionSchema = z.object({
  questionId: z.string().min(1, 'Question ID is required'),
})

export const markPracticeSolvedSchema = z.object({
  questionId: z.string().min(1, 'Question ID is required'),
})

export const removePracticeQuestionSchema = z.object({
  questionId: z.string().min(1, 'Question ID is required'),
})

export const recordPracticeAttemptSchema = z.object({
  questionId: z.string().min(1, 'Question ID is required'),
  title: z.string().min(1).max(200),
  topic: z.string().max(100).optional(),
  answerLength: z.number().int().min(0),
  quality: z.enum(['GOOD', 'NEEDS_DETAIL', 'POOR']),
  feedback: z.string().optional(),
})

export const reviewSolutionSchema = z.object({
  questionId: z.string().min(1, 'Question ID is required'),
  title: z.string().min(1).max(200),
  topic: z.string().max(100).optional(),
  solution: z.string().min(30, 'Solution must be at least 30 characters').max(20000, 'Solution too large'),
  language: z.enum(SUPPORTED_CODE_LANGUAGES),
  testCases: z.array(z.object({
    id: z.number(),
    input: z.string().max(2000),
    expected: z.string().max(2000),
  })).max(10, 'Maximum 10 test cases').optional(),
})

// ============================================
// AI SCHEMAS
// ============================================

export const queryAISchema = z.object({
  message: z.string().min(1, 'Message is required').max(2000, 'Message too long').trim(),
})

// ============================================
// CODE RUNNER SCHEMAS
// ============================================

export const runCodeSchema = z.object({
  language: z.enum(SUPPORTED_CODE_LANGUAGES),
  code: z.string().min(10, 'Code is too short').max(20000, 'Code too large'),
  testCases: z.array(z.object({
    id: z.number(),
    input: z.string().max(2000),
    expected: z.string().max(2000),
  })).max(10, 'Maximum 10 test cases'),
})

// ============================================
// DIAGNOSTIC SCHEMAS
// ============================================

export const submitDiagnosticSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string().min(1),
    selectedIndex: z.number().int().min(0).max(3),
  })).min(1, 'At least one answer required'),
})

// ============================================
// RESET SCHEMAS
// ============================================

export const resetSchema = z.object({
  confirm: z.literal('yes', { errorMap: () => ({ message: 'Type "yes" to confirm reset' }) }),
})

// ============================================
// VALIDATION HELPER
// ============================================

export function validate<T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; errors: z.ZodError } {
  const result = schema.safeParse(data)
  if (result.success) {
    return { success: true, data: result.data }
  }
  return { success: false, errors: result.error }
}

export function formatZodError(error: z.ZodError): string {
  return error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join('; ')
}

// ============================================
// TYPE EXPORTS
// ============================================

export type LoginInput = z.infer<typeof loginSchema>
export type RegisterInput = z.infer<typeof registerSchema>
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>
export type SelectGoalInput = z.infer<typeof selectGoalSchema>
export type CompleteStageInput = z.infer<typeof completeStageSchema>
export type ToggleTopicInput = z.infer<typeof toggleTopicSchema>
export type LogSessionInput = z.infer<typeof logSessionSchema>
export type AddPracticeQuestionInput = z.infer<typeof addPracticeQuestionSchema>
export type RecordPracticeAttemptInput = z.infer<typeof recordPracticeAttemptSchema>
export type ReviewSolutionInput = z.infer<typeof reviewSolutionSchema>
export type QueryAIInput = z.infer<typeof queryAISchema>
export type RunCodeInput = z.infer<typeof runCodeSchema>
export type SubmitDiagnosticInput = z.infer<typeof submitDiagnosticSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
