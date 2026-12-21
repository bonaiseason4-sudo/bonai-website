// Input validators for API requests. Each throws ValidationError, which the error handler turns into a 400.

import { normalizeAnswer } from './answerMatch'

export class ValidationError extends Error {
  constructor(message: string, public code?: string) {
    super(message)
  }
}

// IDs appear in page URLs, so keep them to URL-safe characters.
const ID_PATTERN = /^[A-Za-z0-9_-]{1,100}$/

export function requiredId(value: unknown, field: string): string {
  const id = typeof value === 'string' ? value.trim() : ''
  if (!ID_PATTERN.test(id)) throw new ValidationError(`${field} must be 1-100 characters: English letters, numbers, _ or -`)
  return id
}

export function requiredText(value: unknown, field: string, max: number): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new ValidationError(`${field} is required`)
  if (text.length > max) throw new ValidationError(`${field} must be at most ${max} characters`)
  return text
}

export function optionalText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

export function sortOrder(value: unknown): number {
  const number = value === undefined || value === null || value === '' ? 0 : Number(value)
  if (!Number.isInteger(number) || number < 0) throw new ValidationError('sort_order must be a whole number, 0 or more')
  return number
}

export function flag(value: unknown, fallback: boolean): number {
  if (value === undefined || value === null) return fallback ? 1 : 0
  return value === true || value === 1 ? 1 : 0
}

export function oneOf<T extends string>(value: unknown, options: readonly T[], field: string, fallback: T | null): T | null {
  if (value === undefined || value === null || value === '') return fallback
  if (!options.includes(value as T)) throw new ValidationError(`${field} must be one of: ${options.join(', ')}`)
  return value as T
}

// Four-digit years only, so stored dates compare correctly as text.
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/

function isoDate(value: unknown, field: string): string | null {
  const text = typeof value === 'string' ? value.trim() : value
  if (text === undefined || text === null || text === '') return null
  const time = typeof text === 'string' && ISO_DATE_PATTERN.test(text) ? Date.parse(text) : NaN
  const iso = Number.isNaN(time) ? '' : new Date(time).toISOString()
  if (!ISO_DATE_PATTERN.test(iso)) throw new ValidationError(`${field} must be an ISO date and time`, 'INVALID_WINDOW')
  return iso
}

// A lesson's attendance window, stored as ISO UTC. Both ends or neither ('' or null = outside the streak).
export function attendanceWindow(from: unknown, until: unknown): { attend_from: string | null; attend_until: string | null } {
  const start = isoDate(from, 'Attendance start')
  const end = isoDate(until, 'Attendance end')
  if ((start === null) !== (end === null)) throw new ValidationError('Set both the attendance start and end, or neither', 'INVALID_WINDOW')
  if (start !== null && end !== null && end <= start) throw new ValidationError('Attendance end must be after its start', 'INVALID_WINDOW')
  return { attend_from: start, attend_until: end }
}

// Usernames are for logging in: English letters, numbers and _ only.
const USERNAME_PATTERN = /^[A-Za-z0-9_]{1,50}$/
// Display names: Arabic letters and spaces only. Script_Extensions (not Script) so diacritics like ُ count as Arabic.
const ARABIC_NAME_PATTERN = /^[\p{Script_Extensions=Arabic}\s]+$/u
const ARABIC_DIGITS_AND_PUNCTUATION = /[٠-٩۰-۹،؛؟٪-٭۔]/

export function username(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!USERNAME_PATTERN.test(text)) throw new ValidationError('Username must be 1-50 English letters, numbers or _', 'INVALID_USERNAME')
  return text
}

export function arabicName(value: unknown): string {
  const text = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
  if (!text || text.length > 50 || !ARABIC_NAME_PATTERN.test(text) || ARABIC_DIGITS_AND_PUNCTUATION.test(text)) {
    throw new ValidationError('Name must be 1-50 Arabic letters', 'INVALID_NAME')
  }
  return text
}

export function phone(value: unknown): string | null {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text.length > 30) throw new ValidationError('Phone must be at most 30 characters', 'INVALID_PHONE')
  return text || null
}

// Quiz questions. MCQ: 2-6 options, exactly one correct. COMPLETE: 1-10 accepted answers, all correct. Every problem has the code INVALID_QUESTION.
export const QUIZ_LIMITS = { MIN_OPTIONS: 2, MAX_OPTIONS: 6, MAX_ANSWERS: 10, ANSWER_TEXT: 200, MAX_WEIGHT: 100, QUESTION_TEXT: 1000, OPTION_TEXT: 300, COMMENT: 1000 } as const

function quizText(value: unknown, field: string, max: number): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) throw new ValidationError(`${field} is required`, 'INVALID_QUESTION')
  if (text.length > max) throw new ValidationError(`${field} must be at most ${max} characters`, 'INVALID_QUESTION')
  return text
}

function quizComment(value: unknown): string | null {
  if (value !== undefined && value !== null && typeof value !== 'string') throw new ValidationError('Comment must be text', 'INVALID_QUESTION')
  const text = optionalText(value)
  if (text && text.length > QUIZ_LIMITS.COMMENT) throw new ValidationError(`Comment must be at most ${QUIZ_LIMITS.COMMENT} characters`, 'INVALID_QUESTION')
  return text
}

export type QuizQuestionType = 'MCQ' | 'COMPLETE'

// type: the kind the question already has when editing (it never changes); otherwise taken from the body.
export function quizQuestion(body: Record<string, unknown>, currentType?: QuizQuestionType) {
  const weight = body.weight === undefined || body.weight === null || body.weight === '' ? 1 : Number(body.weight)
  if (!Number.isInteger(weight) || weight < 0 || weight > QUIZ_LIMITS.MAX_WEIGHT) {
    throw new ValidationError(`weight must be a whole number from 0 to ${QUIZ_LIMITS.MAX_WEIGHT}`, 'INVALID_QUESTION')
  }
  const type = currentType ?? body.type ?? 'MCQ'
  if (type !== 'MCQ' && type !== 'COMPLETE') throw new ValidationError('type must be MCQ or COMPLETE', 'INVALID_QUESTION')
  const complete = type === 'COMPLETE'
  const options = body.options
  const min = complete ? 1 : QUIZ_LIMITS.MIN_OPTIONS
  const max = complete ? QUIZ_LIMITS.MAX_ANSWERS : QUIZ_LIMITS.MAX_OPTIONS
  if (!Array.isArray(options) || options.length < min || options.length > max) {
    throw new ValidationError(`A question needs ${min}-${max} ${complete ? 'accepted answers' : 'options'}`, 'INVALID_QUESTION')
  }
  const parsed = options.map((option: unknown) => {
    if (typeof option !== 'object' || option === null) throw new ValidationError('Each option must be an object', 'INVALID_QUESTION')
    const item = option as Record<string, unknown>
    return {
      id: typeof item.id === 'string' && item.id ? item.id : null,
      text: quizText(item.text, complete ? 'Answer' : 'Option text', complete ? QUIZ_LIMITS.ANSWER_TEXT : QUIZ_LIMITS.OPTION_TEXT),
      comment: complete ? null : quizComment(item.comment),
      is_correct: complete || item.is_correct === true || item.is_correct === 1 ? 1 : 0,
    }
  })
  const text = quizText(body.text, 'Question text', QUIZ_LIMITS.QUESTION_TEXT)
  if (complete) {
    // Answers that grade the same are one answer; one that is only punctuation could never be matched.
    const normalized = parsed.map((option) => normalizeAnswer(option.text))
    if (normalized.some((answer) => !answer)) throw new ValidationError('An accepted answer needs letters or numbers', 'INVALID_QUESTION')
    if (new Set(normalized).size !== normalized.length) throw new ValidationError('Accepted answers must be different', 'INVALID_QUESTION')
    if ((text.match(/_{3,}/g) ?? []).length > 1) throw new ValidationError('A question can have one blank only', 'INVALID_QUESTION')
  } else {
    if (parsed.filter((option) => option.is_correct === 1).length !== 1) throw new ValidationError('Exactly one option must be correct', 'INVALID_QUESTION')
    if (new Set(parsed.map((option) => option.text)).size !== parsed.length) throw new ValidationError('Options must be different', 'INVALID_QUESTION')
  }
  return { type: type as QuizQuestionType, text, comment: quizComment(body.comment), weight, sort_order: sortOrder(body.sort_order), options: parsed }
}
