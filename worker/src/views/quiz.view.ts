import type { QuizAttemptRow, QuizQuestionWithOptions, QuizRow } from '../models/quiz.model'

// For a student who hasn't submitted yet: no correct answers and no comments.
export function quizStudentView(quiz: QuizRow, questions: QuizQuestionWithOptions[]) {
  return {
    id: quiz.id,
    video_id: quiz.video_id,
    playlist_id: quiz.playlist_id,
    intro: quiz.intro,
    questions: questions.map((question) => ({
      id: question.id,
      text: question.text,
      weight: question.weight,
      options: question.options.map((option) => ({ id: option.id, text: option.text })),
    })),
  }
}

export function quizQuestionView(question: QuizQuestionWithOptions) {
  return {
    id: question.id,
    text: question.text,
    comment: question.comment,
    weight: question.weight,
    sort_order: question.sort_order,
    options: question.options.map((option) => ({ id: option.id, text: option.text, comment: option.comment, is_correct: option.is_correct === 1 })),
  }
}

// After submitting, and for admins: correct answers and comments included.
export function quizFullView(quiz: QuizRow, questions: QuizQuestionWithOptions[]) {
  return { id: quiz.id, video_id: quiz.video_id, playlist_id: quiz.playlist_id, intro: quiz.intro, is_active: quiz.is_active === 1, questions: questions.map(quizQuestionView) }
}

export function quizAttemptView(attempt: QuizAttemptRow, answers: Record<string, string>) {
  return {
    correct: attempt.correct,
    total: attempt.total,
    score: attempt.score,
    max_score: attempt.max_score,
    points: attempt.points,
    submitted_at: attempt.submitted_at,
    answers,
  }
}
