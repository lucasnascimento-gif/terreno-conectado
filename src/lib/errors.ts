import { DbError } from './db'

export type FieldErrors = Record<string, string>

export function extractFieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof DbError)) return {}
  const details = error.response?.fields
  if (!details || typeof details !== 'object') return {}
  const errors: FieldErrors = {}
  for (const [field, msg] of Object.entries(details as Record<string, unknown>)) {
    if (typeof msg === 'string') errors[field] = msg
  }
  return errors
}

export function getErrorMessage(error: unknown): string {
  const msgs = Object.values(extractFieldErrors(error))
  if (msgs.length > 0) return msgs.join(' ')
  return error instanceof Error && error.message ? error.message : 'Ocorreu um erro inesperado.'
}
