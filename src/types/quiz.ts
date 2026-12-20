import type { Progress, ProgressEvent } from './progress'

export interface QuizOption {
  id: string
  text: string
  // Only after submitting (and for admins).
  is_correct?: boolean
  comment?: string | null
}

export interface QuizQuestion {
  id: string
  text: string
  // Marks a correct answer is worth.
  weight: number
  options: QuizOption[]
  // Only after submitting (and for admins).
  comment?: string | null
  sort_order?: number
}

export interface Quiz {
  id: string
  video_id: string
  playlist_id: string
  // A note shown above the questions (e.g. what a word means). Not a question.
  intro?: string | null
  // After submitting, and for admins: false = hidden from students.
  is_active?: boolean
  questions: QuizQuestion[]
}

// Frozen when submitted: later edits to the quiz never change it.
export interface QuizAttempt {
  correct: number
  total: number
  score: number
  max_score: number
  points: number
  submitted_at: string
  answers: Record<string, string>
}

export interface StudentQuiz {
  quiz: Quiz
  attempt: QuizAttempt | null
}

export interface SubmitQuizResult {
  attempt: QuizAttempt
  quiz: Quiz
  progress: Progress
  events: ProgressEvent[]
  points_gained: number
}

export interface QuizQuestionInput {
  text: string
  comment: string | null
  weight: number
  sort_order: number
  options: { id?: string; text: string; comment: string | null; is_correct: boolean }[]
}
