import { ApiError, apiRequest } from '../lib/api'
import type { AdminQuizAttempt, AdminQuizSubmission, Quiz, QuizQuestion, QuizQuestionInput, StudentQuiz, SubmitQuizResult } from '../types/quiz'
import { withProgressOrder } from './progressService'

// null when the quiz row has no quiz (or no questions yet).
export async function getQuiz(videoId: string): Promise<StudentQuiz | null> {
  try {
    return await apiRequest<StudentQuiz>(`/api/videos/${encodeURIComponent(videoId)}/quiz`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export function submitQuiz(quizId: string, answers: Record<string, string>): Promise<SubmitQuizResult> {
  return withProgressOrder(() => apiRequest<SubmitQuizResult>(`/api/quizzes/${encodeURIComponent(quizId)}/submit`, { method: 'POST', body: { answers } }))
}

export function quizErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'تعذّر الاتصال بالخادم. تأكد من الإنترنت وحاول مرة أخرى.'
  if (error.code === 'INCOMPLETE') return 'جاوب على كل الأسئلة الأول وبعدين سلّم.'
  if (error.code === 'ALREADY_SUBMITTED') return 'إنت سلّمت الاختبار ده قبل كده.'
  if (error.code === 'INVALID_BODY') return 'في إجابة مش صحيحة، حدّث الصفحة وحاول تاني.'
  if (error.code === 'NOT_FOUND') return 'الاختبار ده مش متاح دلوقتي.'
  if (error.status === 401) return 'انتهت الجلسة، سجّل الدخول مرة أخرى.'
  return 'حدث خطأ غير متوقع. حاول مرة أخرى.'
}

// Admin

export async function getAdminQuiz(videoId: string): Promise<Quiz | null> {
  const { quiz } = await apiRequest<{ quiz: Quiz | null }>(`/api/admin/videos/${encodeURIComponent(videoId)}/quiz`)
  return quiz
}

export async function createQuiz(videoId: string): Promise<Quiz> {
  const { quiz } = await apiRequest<{ quiz: Quiz }>(`/api/admin/videos/${encodeURIComponent(videoId)}/quiz`, { method: 'POST', body: {} })
  return quiz
}

// Only the fields given change.
export async function updateQuiz(quizId: string, changes: { is_active?: boolean; intro?: string | null }): Promise<Quiz> {
  const { quiz } = await apiRequest<{ quiz: Quiz }>(`/api/admin/quizzes/${encodeURIComponent(quizId)}`, { method: 'PATCH', body: changes })
  return quiz
}

export function setQuizActive(quizId: string, isActive: boolean): Promise<Quiz> {
  return updateQuiz(quizId, { is_active: isActive })
}

// Creates when questionId is missing; otherwise replaces the question and its options.
export async function saveQuestion(quizId: string, body: QuizQuestionInput, questionId?: string): Promise<QuizQuestion> {
  const { question } = questionId
    ? await apiRequest<{ question: QuizQuestion }>(`/api/admin/questions/${encodeURIComponent(questionId)}`, { method: 'PUT', body })
    : await apiRequest<{ question: QuizQuestion }>(`/api/admin/quizzes/${encodeURIComponent(quizId)}/questions`, { method: 'POST', body })
  return question
}

export async function deleteQuestion(questionId: string): Promise<void> {
  await apiRequest(`/api/admin/questions/${encodeURIComponent(questionId)}`, { method: 'DELETE' })
}

export async function getQuizAttempts(quizId: string): Promise<AdminQuizSubmission[]> {
  const { attempts } = await apiRequest<{ attempts: AdminQuizSubmission[] }>(`/api/admin/quizzes/${encodeURIComponent(quizId)}/attempts`)
  return attempts
}

export async function gradeAnswer(attemptId: string, questionId: string, marks: number): Promise<AdminQuizAttempt> {
  const { attempt } = await apiRequest<{ attempt: AdminQuizAttempt }>(`/api/admin/attempts/${encodeURIComponent(attemptId)}/answers/${encodeURIComponent(questionId)}`, { method: 'PATCH', body: { marks } })
  return attempt
}

export function adminQuizErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'تعذّر الاتصال بالخادم. حاول مرة أخرى.'
  if (error.code === 'INVALID_QUESTION') return `تحقق من السؤال: ${error.message}`
  if (error.code === 'INVALID_MARKS') return 'الدرجة لازم تكون رقم صحيح من 0 لحد درجة السؤال.'
  if (error.code === 'QUIZ_EXISTS') return 'الدرس ده عليه اختبار بالفعل.'
  if (error.status === 401) return 'انتهت الجلسة، سجّل الدخول مرة أخرى.'
  if (error.status === 403) return 'هذه العملية للمشرفين فقط.'
  if (error.status === 404) return 'العنصر غير موجود، ربما حُذف بالفعل.'
  return 'حدث خطأ غير متوقع. حاول مرة أخرى.'
}
