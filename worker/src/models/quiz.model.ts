import { db } from '../config/db'
import { RULES, type ProgressQuizAttempt } from '../lib/progress'
import type { QuizQuestionType } from '../lib/validate'

export interface QuizRow {
  id: string
  playlist_id: string
  video_id: string
  // 0 = hidden from students (admins still see it and can edit it).
  is_active: number
  // Shown above the questions, to everyone who opens the quiz. null = none.
  intro: string | null
  created_at: string
}

export interface QuizQuestionRow {
  id: string
  quiz_id: string
  // COMPLETE: the student types the answer; the options are the accepted answers.
  type: QuizQuestionType
  text: string
  comment: string | null
  // Marks a correct answer is worth; 0 = asked, but not graded (stored as is_graded = 0).
  weight: number
  sort_order: number
  created_at: string
}

export interface QuizOptionRow {
  id: string
  question_id: string
  text: string
  is_correct: number
  comment: string | null
  sort_order: number
}

export interface QuizQuestionWithOptions extends QuizQuestionRow {
  options: QuizOptionRow[]
}

// correct/total count questions; score/max_score sum their weights. Frozen when submitted.
export interface QuizAttemptRow {
  id: string
  user_id: string
  quiz_id: string
  correct: number
  total: number
  score: number
  max_score: number
  points: number
  submitted_at: string
}

// One answer of an attempt. option_id is '' for a typed answer, answer_text null for a chosen one.
export interface QuizAnswerRow {
  question_id: string
  option_id: string
  answer_text: string | null
  marks: number
  max_marks: number
  is_correct: number
  // When an admin changed the marks; null = the server's own grading.
  graded_at: string | null
}

export type QuizAttemptWithAnswers = { attempt: QuizAttemptRow; answers: QuizAnswerRow[] }

// An option `id` of the question being edited keeps that option (and the students' old answers
// pointing at it); options without one are new.
export interface QuizOptionInput {
  id: string | null
  text: string
  comment: string | null
  is_correct: number
}

export interface QuizQuestionInput {
  type: QuizQuestionType
  text: string
  comment: string | null
  weight: number
  sort_order: number
  options: QuizOptionInput[]
}

// A quiz students can open: shown, on an active lesson or quiz row of an active playlist.
const ACTIVE_QUIZ = `SELECT q.* FROM quizzes q
  JOIN videos v ON v.id = q.video_id
  JOIN playlists p ON p.id = v.playlist_id
  WHERE q.is_active = 1 AND v.is_active = 1 AND p.is_active = 1`

const insertOption = () => db.prepare('INSERT INTO quiz_options (id, question_id, text, is_correct, comment, sort_order) VALUES (?, ?, ?, ?, ?, ?)')

// Answers saved before marks were stored: worked out from the chosen option and the question's weight.
const ANSWERS = `SELECT a.attempt_id, a.question_id, a.option_id, a.answer_text, a.graded_at,
    COALESCE(a.marks, CASE WHEN o.is_correct = 1 THEN q.weight ELSE 0 END) AS marks,
    COALESCE(a.max_marks, q.weight, 0) AS max_marks,
    COALESCE(a.is_correct, o.is_correct, 0) AS is_correct
  FROM quiz_answers a
  LEFT JOIN quiz_questions q ON q.id = a.question_id
  LEFT JOIN quiz_options o ON o.id = a.option_id`

type StoredQuestion = QuizQuestionRow & { is_graded: number }
const readQuestion = ({ is_graded, ...row }: StoredQuestion): QuizQuestionRow => ({ ...row, weight: is_graded ? row.weight : 0 })
// The weight and is_graded columns for a question's marks.
const storedWeight = (weight: number) => [Math.max(1, weight), weight > 0 ? 1 : 0] as const

export const QuizModel = {
  async findById(id: string): Promise<QuizRow | null> {
    return db.prepare('SELECT * FROM quizzes WHERE id = ?').bind(id).first<QuizRow>()
  },

  // Admin: the quiz of a lesson or quiz row, whatever its visibility.
  async findByVideo(videoId: string): Promise<QuizRow | null> {
    return db.prepare('SELECT * FROM quizzes WHERE video_id = ?').bind(videoId).first<QuizRow>()
  },

  // Students: only a shown quiz on an active lesson or quiz row of an active playlist.
  async findActiveByVideo(videoId: string): Promise<QuizRow | null> {
    return db.prepare(`${ACTIVE_QUIZ} AND q.video_id = ?`).bind(videoId).first<QuizRow>()
  },

  async findActiveById(id: string): Promise<QuizRow | null> {
    return db.prepare(`${ACTIVE_QUIZ} AND q.id = ?`).bind(id).first<QuizRow>()
  },

  async create(data: Pick<QuizRow, 'id' | 'playlist_id' | 'video_id' | 'is_active'>): Promise<QuizRow> {
    const row = await db
      .prepare('INSERT INTO quizzes (id, playlist_id, video_id, is_active) VALUES (?, ?, ?, ?) RETURNING *')
      .bind(data.id, data.playlist_id, data.video_id, data.is_active)
      .first<QuizRow>()
    return row!
  },

  // Changes only the fields given.
  async update(id: string, changes: Partial<Pick<QuizRow, 'is_active' | 'intro'>>): Promise<QuizRow | null> {
    const fields = Object.keys(changes) as (keyof typeof changes)[]
    if (!fields.length) return this.findById(id)
    const sets = fields.map((field) => `${field} = ?`).join(', ')
    return db.prepare(`UPDATE quizzes SET ${sets} WHERE id = ? RETURNING *`).bind(...fields.map((field) => changes[field] ?? null), id).first<QuizRow>()
  },

  // Deletes its questions, options and attempts too (ON DELETE CASCADE).
  async delete(id: string): Promise<boolean> {
    const result = await db.prepare('DELETE FROM quizzes WHERE id = ?').bind(id).run()
    return result.meta.changes > 0
  },

  async questions(quizId: string): Promise<QuizQuestionWithOptions[]> {
    const [questions, options] = await db.batch([
      db.prepare('SELECT * FROM quiz_questions WHERE quiz_id = ? ORDER BY sort_order, created_at, id').bind(quizId),
      db
        .prepare(
          `SELECT o.* FROM quiz_options o
           JOIN quiz_questions q ON q.id = o.question_id
           WHERE q.quiz_id = ?
           ORDER BY o.sort_order, o.rowid`,
        )
        .bind(quizId),
    ])
    const byQuestion = new Map<string, QuizOptionRow[]>()
    for (const option of options.results as unknown as QuizOptionRow[]) {
      const list = byQuestion.get(option.question_id) ?? []
      list.push(option)
      byQuestion.set(option.question_id, list)
    }
    return (questions.results as unknown as StoredQuestion[]).map((question) => ({ ...readQuestion(question), options: byQuestion.get(question.id) ?? [] }))
  },

  async findQuestion(id: string): Promise<QuizQuestionWithOptions | null> {
    const question = await db.prepare('SELECT * FROM quiz_questions WHERE id = ?').bind(id).first<StoredQuestion>()
    if (!question) return null
    const { results } = await db.prepare('SELECT * FROM quiz_options WHERE question_id = ? ORDER BY sort_order, rowid').bind(id).all<QuizOptionRow>()
    return { ...readQuestion(question), options: results }
  },

  async createQuestion(quizId: string, data: QuizQuestionInput): Promise<QuizQuestionWithOptions> {
    const id = crypto.randomUUID()
    const option = insertOption()
    await db.batch([
      db
        .prepare('INSERT INTO quiz_questions (id, quiz_id, type, text, comment, weight, is_graded, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, quizId, data.type, data.text, data.comment, ...storedWeight(data.weight), data.sort_order),
      ...data.options.map((item, index) => option.bind(crypto.randomUUID(), id, item.text, item.is_correct, item.comment, index)),
    ])
    return (await QuizModel.findQuestion(id))!
  },

  // Replaces the question and its options in one batch: options sent with one of this question's ids are
  // updated in place, the other old options are removed and options without an id are added.
  async updateQuestion(current: QuizQuestionWithOptions, data: QuizQuestionInput): Promise<QuizQuestionWithOptions> {
    const existing = new Set(current.options.map((item) => item.id))
    const kept = new Set(data.options.map((item) => item.id).filter((id): id is string => id !== null && existing.has(id)))
    const removed = current.options.filter((item) => !kept.has(item.id)).map((item) => item.id)
    const option = insertOption()
    const update = db.prepare('UPDATE quiz_options SET text = ?, is_correct = ?, comment = ?, sort_order = ? WHERE id = ? AND question_id = ?')

    await db.batch([
      db
        .prepare('UPDATE quiz_questions SET text = ?, comment = ?, weight = ?, is_graded = ?, sort_order = ? WHERE id = ?')
        .bind(data.text, data.comment, ...storedWeight(data.weight), data.sort_order, current.id),
      ...(removed.length
        ? [db.prepare(`DELETE FROM quiz_options WHERE question_id = ? AND id IN (${removed.map(() => '?').join(', ')})`).bind(current.id, ...removed)]
        : []),
      ...data.options.map((item, index) =>
        item.id !== null && kept.has(item.id)
          ? update.bind(item.text, item.is_correct, item.comment, index, item.id, current.id)
          : option.bind(crypto.randomUUID(), current.id, item.text, item.is_correct, item.comment, index),
      ),
    ])
    return (await QuizModel.findQuestion(current.id))!
  },

  async deleteQuestion(id: string): Promise<boolean> {
    const result = await db.prepare('DELETE FROM quiz_questions WHERE id = ?').bind(id).run()
    return result.meta.changes > 0
  },

  async findAttempt(userId: string, quizId: string): Promise<QuizAttemptWithAnswers | null> {
    const attempt = await db.prepare('SELECT * FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?').bind(userId, quizId).first<QuizAttemptRow>()
    if (!attempt) return null
    const { results } = await db.prepare(`${ANSWERS} WHERE a.attempt_id = ?`).bind(attempt.id).all<QuizAnswerRow>()
    return { attempt, answers: results }
  },

  // Saves the attempt and its answers together. A second attempt fails on UNIQUE (user_id, quiz_id).
  async insertAttempt(attempt: QuizAttemptRow, answers: QuizAnswerRow[]): Promise<void> {
    const answer = db.prepare('INSERT INTO quiz_answers (attempt_id, question_id, option_id, answer_text, marks, max_marks, is_correct) VALUES (?, ?, ?, ?, ?, ?, ?)')
    await db.batch([
      db
        .prepare('INSERT INTO quiz_attempts (id, user_id, quiz_id, correct, total, score, max_score, points, submitted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(attempt.id, attempt.user_id, attempt.quiz_id, attempt.correct, attempt.total, attempt.score, attempt.max_score, attempt.points, attempt.submitted_at),
      ...answers.map((item) => answer.bind(attempt.id, item.question_id, item.option_id, item.answer_text, item.marks, item.max_marks, item.is_correct)),
    ])
  },

  // Admin: every student's attempt on a quiz, newest first.
  async attemptsOfQuiz(quizId: string): Promise<(QuizAttemptWithAnswers & { user: { name: string | null; username: string } })[]> {
    const [attempts, answers] = await db.batch([
      db
        .prepare(
          `SELECT t.*, u.name AS user_name, u.username FROM quiz_attempts t
           JOIN users u ON u.id = t.user_id
           WHERE t.quiz_id = ? ORDER BY t.submitted_at DESC, t.id`,
        )
        .bind(quizId),
      db.prepare(`${ANSWERS} JOIN quiz_attempts t ON t.id = a.attempt_id WHERE t.quiz_id = ?`).bind(quizId),
    ])
    const byAttempt = new Map<string, QuizAnswerRow[]>()
    for (const row of answers.results as unknown as (QuizAnswerRow & { attempt_id: string })[]) {
      byAttempt.set(row.attempt_id, [...(byAttempt.get(row.attempt_id) ?? []), row])
    }
    return (attempts.results as unknown as (QuizAttemptRow & { user_name: string | null; username: string })[]).map(({ user_name, username, ...attempt }) => ({
      attempt,
      user: { name: user_name, username },
      answers: byAttempt.get(attempt.id) ?? [],
    }))
  },

  async findAttemptById(id: string): Promise<QuizAttemptWithAnswers | null> {
    const attempt = await db.prepare('SELECT * FROM quiz_attempts WHERE id = ?').bind(id).first<QuizAttemptRow>()
    if (!attempt) return null
    const { results } = await db.prepare(`${ANSWERS} WHERE a.attempt_id = ?`).bind(id).all<QuizAnswerRow>()
    return { attempt, answers: results }
  },

  // Admin: gives an answer other marks and moves the attempt's score, correct count and points by the difference.
  async gradeAnswer(attemptId: string, answer: QuizAnswerRow, marks: number, now: string): Promise<void> {
    // A question worth no marks has nothing to change: its answer stays right or wrong as it was.
    const correct = answer.max_marks > 0 ? (marks >= answer.max_marks ? 1 : 0) : answer.is_correct
    const score = 'MAX(0, MIN(max_score, score + ?1))'
    await db.batch([
      db
        .prepare('UPDATE quiz_answers SET marks = ?, max_marks = ?, is_correct = ?, graded_at = ? WHERE attempt_id = ? AND question_id = ?')
        .bind(marks, answer.max_marks, correct, now, attemptId, answer.question_id),
      db
        .prepare(`UPDATE quiz_attempts SET score = ${score}, points = ${score} * ?2, correct = MAX(0, MIN(total, correct + ?3)) WHERE id = ?4`)
        .bind(marks - answer.marks, RULES.QUIZ_POINTS_PER_MARK, correct - answer.is_correct, attemptId),
    ])
  },

  // The user's attempts on quizzes of active playlists, for computeProgress.
  async attemptsForProgress(userId: string): Promise<ProgressQuizAttempt[]> {
    const { results } = await db
      .prepare(
        `SELECT q.playlist_id, a.score, a.max_score, a.points FROM quiz_attempts a
         JOIN quizzes q ON q.id = a.quiz_id
         JOIN playlists p ON p.id = q.playlist_id
         WHERE a.user_id = ? AND p.is_active = 1`,
      )
      .bind(userId)
      .all<ProgressQuizAttempt>()
    return results
  },
}
