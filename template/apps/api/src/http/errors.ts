import { ApiErrorDTOSchema, type ApiErrorDTO } from '@starter/shared/api-error'
import type { z } from 'zod/v4-mini'

export class RepositoryError extends Error {
  constructor(
    readonly code: 'conflict' | 'not_found',
    message: string,
  ) {
    super(message)
    this.name = 'RepositoryError'
  }
}

export function errorBody(code: string, message: string): ApiErrorDTO {
  return ApiErrorDTOSchema.parse({
    error: { code, message },
  })
}

export function formatZodError(error: z.core.$ZodError) {
  return error.issues
    .map((issue) => {
      const path = issue.path.join('.')
      return path.length > 0 ? `${path}: ${issue.message}` : issue.message
    })
    .join('; ')
}

const ruleMessages: Array<[string, string]> = [
  ['organisasi harus tetap punya owner', 'Organisasi harus tetap punya owner'],
]

export function databaseRuleMessage(error: unknown) {
  const seen = new Set<unknown>()
  let current = error

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current)
    const record = current as { code?: unknown; message?: unknown; cause?: unknown }
    const message = typeof record.message === 'string' ? record.message : ''
    const code = record.code
    if (code === '23514' || code === 'P0001' || message.length > 0) {
      const match = ruleMessages.find(([needle]) => message.includes(needle))
      if (match) return match[1]
    }
    if (!('cause' in record)) return null
    current = record.cause
  }

  return null
}

export function isConstraintError(error: unknown, code: '23001' | '23503' | '23505') {
  const seen = new Set<unknown>()
  let current = error

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current)
    if ('code' in current && current.code === code) return true
    if (!('cause' in current)) return false
    current = current.cause
  }

  return false
}
