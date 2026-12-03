// SmartPrep Validation Middleware
// Zod-based request validation for Express

import { Request, Response, NextFunction } from 'express'
import { ZodTypeAny, ZodError } from 'zod'
import { createErrorResponse, ErrorCodes, HttpStatus } from '../lib/api-response.js'
import { formatZodError } from '../lib/validators.js'

// ============================================
// VALIDATION MIDDLEWARE FACTORY
// ============================================

export function validate(schema: ZodTypeAny) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Validate body, query, and params
      await schema.parseAsync({
        body: req.body,
        query: req.query,
        params: req.params,
      })
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(HttpStatus.BAD_REQUEST).json(
          createErrorResponse(
            ErrorCodes.VALIDATION_ERROR,
            'Validation failed',
            HttpStatus.BAD_REQUEST,
            { details: formatZodError(error) }
          )
        )
        return
      }
      next(error)
    }
  }
}

// ============================================
// SPECIFIC VALIDATORS
// ============================================

export const validateBody = (schema: ZodTypeAny) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.body = await schema.parseAsync(req.body)
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(HttpStatus.BAD_REQUEST).json(
          createErrorResponse(
            ErrorCodes.VALIDATION_ERROR,
            'Invalid request body',
            HttpStatus.BAD_REQUEST,
            { details: formatZodError(error) }
          )
        )
        return
      }
      next(error)
    }
  }

export const validateQuery = (schema: ZodTypeAny) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.query = await schema.parseAsync(req.query)
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(HttpStatus.BAD_REQUEST).json(
          createErrorResponse(
            ErrorCodes.VALIDATION_ERROR,
            'Invalid query parameters',
            HttpStatus.BAD_REQUEST,
            { details: formatZodError(error) }
          )
        )
        return
      }
      next(error)
    }
  }

export const validateParams = (schema: ZodTypeAny) =>
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.params = await schema.parseAsync(req.params)
      next()
    } catch (error) {
      if (error instanceof ZodError) {
        res.status(HttpStatus.BAD_REQUEST).json(
          createErrorResponse(
            ErrorCodes.VALIDATION_ERROR,
            'Invalid route parameters',
            HttpStatus.BAD_REQUEST,
            { details: formatZodError(error) }
          )
        )
        return
      }
      next(error)
    }
  }
