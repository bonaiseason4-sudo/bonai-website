import type { Request, Response } from 'express'
import { RULES } from '../lib/progress'
import { quizQuestion, ValidationError } from '../lib/validate'
import { QuizModel, type QuizAttemptRow } from '../models/quiz.model'
import type { UserRow } from '../models/user.model'
import { VideoModel } from '../models/video.model'
import { BadgeService } from '../services/badge.service'
import { ProgressService } from '../services/progress.service'
import { quizAttemptView, quizFullView, quizQuestionView, quizStudentView } from '../views/quiz.view'

type IdParams = { id: string }

function fail(res: Response, status: number, code: string, error: string) {
  res.status(status).json({ error, code })
}

const isPlainObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

export const QuizController = {
  // A student's view of the quiz on a lesson or quiz row: questions only until submitted, then everything with their answers.
  async show(req: Request<IdParams>, res: Response) {
    const user = res.locals.user as UserRow
    const quiz = await QuizModel.findActiveByVideo(req.params.id)
    if (!quiz) return fail(res, 404, 'NOT_FOUND', 'Quiz not found')
    const [questions, found] = await Promise.all([QuizModel.questions(quiz.id), QuizModel.findAttempt(user.id, quiz.id)])
    if (found) return void res.json({ quiz: quizFullView(quiz, questions), attempt: quizAttemptView(found.attempt, found.answers) })
    if (!questions.length) return fail(res, 404, 'NOT_FOUND', 'Quiz has no questions')
    res.json({ quiz: quizStudentView(quiz, questions), attempt: null })
  },

  // One attempt per quiz, graded here. The score and points are frozen in the attempt.
  async submit(req: Request<IdParams>, res: Response) {
    const user = res.locals.user as UserRow
    const quiz = await QuizModel.findActiveById(req.params.id)
    if (!quiz) return fail(res, 404, 'NOT_FOUND', 'Quiz not found')
    if (await QuizModel.findAttempt(user.id, quiz.id)) return fail(res, 409, 'ALREADY_SUBMITTED', 'This quiz was already submitted')

    const answers = req.body?.answers
    if (!isPlainObject(answers) || Object.values(answers).some((value) => typeof value !== 'string')) {
      return fail(res, 400, 'INVALID_BODY', 'answers must be an object of question_id: option_id')
    }
    const questions = await QuizModel.questions(quiz.id)
    if (!questions.length) return fail(res, 404, 'NOT_FOUND', 'Quiz has no questions')
    const known = new Set(questions.map((question) => question.id))
    if (Object.keys(answers).some((id) => !known.has(id))) return fail(res, 400, 'INVALID_BODY', 'answers has an unknown question')

    let correct = 0
    let score = 0
    let maxScore = 0
    const chosen: Record<string, string> = {}
    for (const question of questions) {
      const optionId = answers[question.id] as string | undefined
      if (optionId === undefined) return fail(res, 400, 'INCOMPLETE', 'Answer every question before submitting')
      const option = question.options.find((item) => item.id === optionId)
      if (!option) return fail(res, 400, 'INVALID_BODY', 'An answer is not an option of its question')
      chosen[question.id] = optionId
      maxScore += question.weight
      if (option.is_correct === 1) {
        correct += 1
        score += question.weight
      }
    }

    const now = new Date().toISOString()
    const data = await ProgressService.load(user.id)
    const before = ProgressService.compute(user, data, now)
    const attempt: QuizAttemptRow = {
      id: crypto.randomUUID(),
      user_id: user.id,
      quiz_id: quiz.id,
      correct,
      total: questions.length,
      score,
      max_score: maxScore,
      points: score * RULES.QUIZ_POINTS_PER_MARK,
      submitted_at: now,
    }
    try {
      await QuizModel.insertAttempt(attempt, chosen)
    } catch (error) {
      // Two submits at once: the other one won.
      if (String((error as Error)?.message ?? error).includes('UNIQUE constraint failed')) {
        return fail(res, 409, 'ALREADY_SUBMITTED', 'This quiz was already submitted')
      }
      throw error
    }

    const quizAttempts = [...data.quizAttempts, { playlist_id: quiz.playlist_id, score, max_score: maxScore, points: attempt.points }]
    const after = ProgressService.compute(user, { ...data, quizAttempts }, now)
    const badges = await BadgeService.evaluate(user, after, now)
    res.json({
      attempt: quizAttemptView(attempt, chosen),
      quiz: quizFullView(quiz, questions),
      progress: after,
      events: badges.map((badge) => ({ type: 'BADGE_EARNED' as const, badge })),
      points_gained: after.points - before.points,
    })
  },
}

export const AdminQuizController = {
  async show(req: Request<IdParams>, res: Response) {
    const quiz = await QuizModel.findByVideo(req.params.id)
    res.json({ quiz: quiz ? quizFullView(quiz, await QuizModel.questions(quiz.id)) : null })
  },

  // The quiz of a lesson or quiz row; its id is QUIZ_<video id>. It starts hidden until the admin shows it.
  async create(req: Request<IdParams>, res: Response) {
    const video = await VideoModel.findById(req.params.id)
    if (!video) return fail(res, 404, 'NOT_FOUND', 'Video not found')
    if (await QuizModel.findByVideo(video.id)) return fail(res, 409, 'QUIZ_EXISTS', 'This lesson already has a quiz')
    const quiz = await QuizModel.create({ id: `QUIZ_${video.id}`, playlist_id: video.playlist_id, video_id: video.id, is_active: 0 })
    res.status(201).json({ quiz: quizFullView(quiz, []) })
  },

  // Show or hide the quiz for students, and/or change its intro. Only the fields sent change.
  async update(req: Request<IdParams>, res: Response) {
    const body = isPlainObject(req.body) ? req.body : {}
    const changes: { is_active?: number; intro?: string | null } = {}
    if ('is_active' in body) {
      if (typeof body.is_active !== 'boolean') return fail(res, 400, 'INVALID_BODY', 'is_active must be true or false')
      changes.is_active = body.is_active ? 1 : 0
    }
    if ('intro' in body) {
      if (body.intro !== null && typeof body.intro !== 'string') return fail(res, 400, 'INVALID_BODY', 'intro must be text or null')
      const intro = typeof body.intro === 'string' ? body.intro.trim() : ''
      if (intro.length > 2000) throw new ValidationError('intro must be at most 2000 characters')
      changes.intro = intro || null
    }
    if (!Object.keys(changes).length) return fail(res, 400, 'INVALID_BODY', 'Send is_active and/or intro')
    const quiz = await QuizModel.update(req.params.id, changes)
    if (!quiz) return fail(res, 404, 'NOT_FOUND', 'Quiz not found')
    res.json({ quiz: quizFullView(quiz, await QuizModel.questions(quiz.id)) })
  },

  async destroy(req: Request<IdParams>, res: Response) {
    return (await QuizModel.delete(req.params.id)) ? void res.status(204).end() : fail(res, 404, 'NOT_FOUND', 'Quiz not found')
  },

  async addQuestion(req: Request<IdParams>, res: Response) {
    const quiz = await QuizModel.findById(req.params.id)
    if (!quiz) return fail(res, 404, 'NOT_FOUND', 'Quiz not found')
    const input = quizQuestion(req.body ?? {})
    // New questions never reuse ids.
    const question = await QuizModel.createQuestion(quiz.id, { ...input, options: input.options.map((option) => ({ ...option, id: null })) })
    res.status(201).json({ question: quizQuestionView(question) })
  },

  async updateQuestion(req: Request<IdParams>, res: Response) {
    const current = await QuizModel.findQuestion(req.params.id)
    if (!current) return fail(res, 404, 'NOT_FOUND', 'Question not found')
    const question = await QuizModel.updateQuestion(current, quizQuestion(req.body ?? {}))
    res.json({ question: quizQuestionView(question) })
  },

  async destroyQuestion(req: Request<IdParams>, res: Response) {
    return (await QuizModel.deleteQuestion(req.params.id)) ? void res.status(204).end() : fail(res, 404, 'NOT_FOUND', 'Question not found')
  },
}
