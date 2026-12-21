import { Router } from 'express'
import { AdminAttachmentController, AdminPlaylistController, AdminVideoController } from '../controllers/admin.controller'
import { AdminQuizController } from '../controllers/quiz.controller'
import { requireAuth, requireRole } from '../middleware/auth'

// Everything here needs a logged-in admin. Reads include hidden lessons and attachments;
// hidden playlists are left out and can only be changed in the database.
export const adminRoutes = Router()

adminRoutes.use(requireAuth, requireRole('admin'))

adminRoutes.get('/playlists', AdminPlaylistController.index)
adminRoutes.post('/playlists', AdminPlaylistController.create)
adminRoutes.get('/playlists/:id', AdminPlaylistController.show)
adminRoutes.put('/playlists/:id', AdminPlaylistController.update)
adminRoutes.delete('/playlists/:id', AdminPlaylistController.destroy)
adminRoutes.get('/playlists/:id/videos', AdminPlaylistController.videos)

adminRoutes.post('/videos', AdminVideoController.create)
adminRoutes.put('/videos/:id', AdminVideoController.update)
adminRoutes.delete('/videos/:id', AdminVideoController.destroy)
adminRoutes.get('/videos/:id/attachments', AdminVideoController.attachments)

adminRoutes.post('/attachments', AdminAttachmentController.create)
adminRoutes.put('/attachments/:id', AdminAttachmentController.update)
adminRoutes.delete('/attachments/:id', AdminAttachmentController.destroy)

adminRoutes.get('/videos/:id/quiz', AdminQuizController.show)
adminRoutes.post('/videos/:id/quiz', AdminQuizController.create)
adminRoutes.patch('/quizzes/:id', AdminQuizController.update)
adminRoutes.delete('/quizzes/:id', AdminQuizController.destroy)
adminRoutes.post('/quizzes/:id/questions', AdminQuizController.addQuestion)
adminRoutes.get('/quizzes/:id/attempts', AdminQuizController.attempts)
adminRoutes.patch('/attempts/:id/answers/:questionId', AdminQuizController.gradeAnswer)
adminRoutes.put('/questions/:id', AdminQuizController.updateQuestion)
adminRoutes.delete('/questions/:id', AdminQuizController.destroyQuestion)
