import type { Progress, ProgressEvent } from './progress'

export interface QuizOption {
  id: string
  text: string
  // Only after submitting (and for admins).
  is_correct?: boolean
  comment?: string | null
}

// COMPLETE («أكمل»): the student types the answer; its options are the accepted answers (empty before submitting).
export type QuizQuestionType = 'MCQ' | 'COMPLETE'

export interface QuizQuestion {
  id: string
  type: QuizQuestionType
  text: string
  // Marks a correct answer is worth; 0 = not graded.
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

export interface QuizGrade {
  marks: number
  max_marks: number
  correct: boolean
  // An admin changed the marks the server gave.
  edited: boolean
}

// Later edits to the quiz never change it; only an admin changing an answer's marks does.
export interface QuizAttempt {
  correct: number
  total: number
  score: number
  max_score: number
  points: number
  submitted_at: string
  // question id -> the chosen option's id, or the typed text.
  answers: Record<string, string>
  grades: Record<string, QuizGrade>
}

export interface AdminQuizAttempt extends QuizAttempt {
  id: string
}

export interface AdminQuizSubmission extends AdminQuizAttempt {
  user: { name: string | null; username: string }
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
  type: QuizQuestionType
  text: string
  comment: string | null
  weight: number
  sort_order: number
  options: { id?: string; text: string; comment: string | null; is_correct: boolean }[]
}
