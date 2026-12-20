import { computeProgress, type Progress, type ProgressMark, type ProgressQuizAttempt } from '../lib/progress'
import { AttendanceModel } from '../models/attendance.model'
import { QuizModel } from '../models/quiz.model'
import type { UserRow } from '../models/user.model'
import { VideoModel, type AttendableLesson } from '../models/video.model'

export interface ProgressData {
  lessons: AttendableLesson[]
  marks: ProgressMark[]
  quizAttempts: ProgressQuizAttempt[]
}

// Progress is never stored: it is rebuilt from the lessons, the user's marks and quiz attempts on every request,
// so a changed lesson window or rule in lib/progress.ts applies to everyone at once.
export const ProgressService = {
  async load(userId: string): Promise<ProgressData> {
    const [lessons, marks, quizAttempts] = await Promise.all([
      VideoModel.findAttendable(),
      AttendanceModel.findByUser(userId),
      QuizModel.attemptsForProgress(userId),
    ])
    return { lessons, marks, quizAttempts }
  },

  compute(user: UserRow, { lessons, marks, quizAttempts }: ProgressData, now = new Date().toISOString()): Progress {
    return computeProgress({ lessons, marks, quizAttempts, userCreatedAt: user.created_at, now })
  },

  async forUser(user: UserRow): Promise<Progress> {
    return ProgressService.compute(user, await ProgressService.load(user.id))
  },
}
