import { Router } from 'express'
import { QuizController } from '../controllers/quiz.controller'
import { requireAuth } from '../middleware/auth'

// GET /api/videos/:id/quiz is registered in routes/index.ts, ahead of the cached /videos mount.
export const quizRoutes = Router()

quizRoutes.use(requireAuth)
quizRoutes.post('/:id/submit', QuizController.submit)
