import type { QuizAnswerRow, QuizAttemptRow, QuizQuestionWithOptions, QuizRow } from '../models/quiz.model'

// For a student who hasn't submitted yet: no correct answers and no comments.
// A COMPLETE question's options are its accepted answers, so they are left out too.
export function quizStudentView(quiz: QuizRow, questions: QuizQuestionWithOptions[]) {
  return {
    id: quiz.id,
    video_id: quiz.video_id,
    playlist_id: quiz.playlist_id,
    intro: quiz.intro,
    questions: questions.map((question) => ({
      id: question.id,
      type: question.type,
      text: question.text,
      weight: question.weight,
      options: (question.type === 'COMPLETE' ? [] : question.options).map((option) => ({ id: option.id, text: option.text })),
    })),
  }
}

export function quizQuestionView(question: QuizQuestionWithOptions) {
  return {
    id: question.id,
    type: question.type,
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

// answers: question_id -> the chosen option's id, or the typed text. grades: the marks each answer got;
// edited = an admin changed them.
export function quizAttemptView(attempt: QuizAttemptRow, answers: QuizAnswerRow[]) {
  return {
    correct: attempt.correct,
    total: attempt.total,
    score: attempt.score,
    max_score: attempt.max_score,
    points: attempt.points,
    submitted_at: attempt.submitted_at,
    answers: Object.fromEntries(answers.map((item) => [item.question_id, item.answer_text ?? item.option_id])),
    grades: Object.fromEntries(answers.map((item) => [item.question_id, { marks: item.marks, max_marks: item.max_marks, correct: item.is_correct === 1, edited: item.graded_at !== null }])),
  }
}

export function quizAdminAttemptView(attempt: QuizAttemptRow, answers: QuizAnswerRow[]) {
  return { id: attempt.id, ...quizAttemptView(attempt, answers) }
}
