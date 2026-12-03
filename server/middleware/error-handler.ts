// SmartPrep Global Error Handler
// Centralized error handling for Express

import { Request, Response, NextFunction } from 'express'
import { ZodError } from 'zod'
import { Prisma } from '@prisma/client'
import { createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { formatZodError } from '../lib/validators.js'

// ============================================
// CUSTOM ERROR CLASSES
// ============================================

export class AppError extends Error {
  public readonly code: string
  public readonly statusCode: number
  public readonly details?: Record<string, unknown>
  public readonly isOperational: boolean

  constructor(
    message: string,
    code: string = ErrorCodes.INTERNAL_ERROR,
    statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR,
    details?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.statusCode = statusCode
    this.details = details
    this.isOperational = true

    Error.captureStackTrace(this, this.constructor)
  }
}

export class ValidationError extends AppError {
  constructor(message: string, details?: Record<string, unknown>) {
    super(message, ErrorCodes.VALIDATION_ERROR, HttpStatus.BAD_REQUEST, details)
    this.name = 'ValidationError'
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication required', code: string = ErrorCodes.UNAUTHORIZED) {
    super(message, code, HttpStatus.UNAUTHORIZED)
    this.name = 'AuthenticationError'
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Access denied') {
    super(message, ErrorCodes.FORBIDDEN, HttpStatus.FORBIDDEN)
    this.name = 'AuthorizationError'
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, ErrorCodes.NOT_FOUND, HttpStatus.NOT_FOUND)
    this.name = 'NotFoundError'
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, ErrorCodes.CONFLICT, HttpStatus.CONFLICT)
    this.name = 'ConflictError'
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Too many requests', retryAfter?: number) {
    super(message, ErrorCodes.RATE_LIMITED, HttpStatus.TOO_MANY_REQUESTS, { retryAfter })
    this.name = 'RateLimitError'
  }
}

// ============================================
// ERROR HANDLER
// ============================================

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log error
  console.error(`[ERROR] ${req.method} ${req.path}`, {
    message: err.message,
    stack: err.stack,
    userId: req.userId,
    ip: req.ip,
  })

  // Handle known operational errors
  if (err instanceof AppError) {
    res.status(err.statusCode).json(
      createErrorResponse(err.code as any, err.message, err.statusCode as any, err.details)
    )
    return
  }

  // Handle Zod validation errors
  if (err instanceof ZodError) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(
        ErrorCodes.VALIDATION_ERROR,
        'Validation failed',
        HttpStatus.BAD_REQUEST,
        { details: formatZodError(err) }
      )
    )
    return
  }

  // Handle Prisma errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    handlePrismaError(err, res)
    return
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Invalid data provided', HttpStatus.BAD_REQUEST)
    )
    return
  }

  // Handle JSON parse errors
  if (err instanceof SyntaxError && 'status' in err && err.status === 400 && 'body' in err) {
    res.status(HttpStatus.BAD_REQUEST).json(
      createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Invalid JSON in request body', HttpStatus.BAD_REQUEST)
    )
    return
  }

  // Unknown error - don't leak details in production
  const isDevelopment = process.env.NODE_ENV === 'development'
  res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
    createErrorResponse(
      ErrorCodes.INTERNAL_ERROR,
      isDevelopment ? err.message : 'An unexpected error occurred',
      HttpStatus.INTERNAL_SERVER_ERROR,
      isDevelopment ? { stack: err.stack } : undefined
    )
  )
}

// ============================================
// PRISMA ERROR HANDLING
// ============================================

function handlePrismaError(err: Prisma.PrismaClientKnownRequestError, res: Response): void {
  switch (err.code) {
    case 'P2002': {
      // Unique constraint violation
      const target = err.meta?.target as string[] | undefined
      const field = target?.[0] || 'field'
      res.status(HttpStatus.CONFLICT).json(
        createErrorResponse(ErrorCodes.ALREADY_EXISTS, `${field} already exists`, HttpStatus.CONFLICT)
      )
      break
    }
    case 'P2003': {
      // Foreign key constraint violation
      res.status(HttpStatus.BAD_REQUEST).json(
        createErrorResponse(ErrorCodes.VALIDATION_ERROR, 'Referenced record does not exist', HttpStatus.BAD_REQUEST)
      )
      break
    }
    case 'P2025': {
      // Record not found
      res.status(HttpStatus.NOT_FOUND).json(
        createErrorResponse(ErrorCodes.NOT_FOUND, 'Record not found', HttpStatus.NOT_FOUND)
      )
      break
    }
    default: {
      res.status(HttpStatus.INTERNAL_SERVER_ERROR).json(
        createErrorResponse(ErrorCodes.DATABASE_ERROR, 'Database operation failed', HttpStatus.INTERNAL_SERVER_ERROR)
      )
    }
  }
}

// ============================================
// ASYNC HANDLER WRAPPER
// ============================================

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next)
  }
}

// ============================================
// NOT FOUND HANDLER
// ============================================

export function notFoundHandler(req: Request, res: Response): void {
  res.status(HttpStatus.NOT_FOUND).json(
    createErrorResponse(ErrorCodes.NOT_FOUND, `Route ${req.method} ${req.path} not found`, HttpStatus.NOT_FOUND)
  )
}
