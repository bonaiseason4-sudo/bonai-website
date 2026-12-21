import { useState, type FormEvent } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { adminQuizErrorMessage, getQuizAttempts, gradeAnswer } from '../../services/quizService'
import type { AdminQuizAttempt, Quiz, QuizQuestion } from '../../types/quiz'
import { BlankText } from './BlankText'

// Admins only: each student's answers with the marks the server gave, which the admin can change.
export function QuizSubmissions({ quiz, onGraded }: { quiz: Quiz; onGraded: () => void }) {
  const { data, loading, error, reload } = useAsync(() => getQuizAttempts(quiz.id), [quiz.id])
  // Attempts whose marks were changed here, over what was loaded.
  const [changed, setChanged] = useState<Record<string, AdminQuizAttempt>>({})

  if (loading && !data) return <p className="quiz-admin__empty">جارٍ تحميل إجابات الطلاب...</p>
  if (error && !data) return <p className="form-error" role="alert">تعذّر تحميل إجابات الطلاب. <button type="button" className="text-link quiz-retry" onClick={reload}>حاول تاني</button></p>
  if (!data?.length) return <p className="quiz-admin__empty">لسه مفيش طالب سلّم الاختبار ده.</p>

  return (
    <div className="quiz-submissions">
      {data.map((loaded) => {
        const attempt = changed[loaded.id] ?? loaded
        return (
          <details key={loaded.id} className="quiz-submission">
            <summary>
              <strong>{loaded.user.name || loaded.user.username}</strong>
              <span>{attempt.score} من {attempt.max_score}</span>
            </summary>
            <ol>
              {quiz.questions.map((question, index) => {
                const grade = attempt.grades[question.id]
                return (
                  <li key={question.id}>
                    <p className="quiz-submission__question"><b>{index + 1}.</b> <BlankText text={question.text} /></p>
                    {grade ? (
                      <GradeForm
                        attempt={attempt}
                        question={question}
                        onSaved={(next) => { setChanged((current) => ({ ...current, [loaded.id]: next })); onGraded() }}
                      />
                    ) : <p className="quiz-admin__empty">السؤال ده اتضاف بعد ما الطالب سلّم.</p>}
                  </li>
                )
              })}
            </ol>
          </details>
        )
      })}
    </div>
  )
}

function GradeForm({ attempt, question, onSaved }: { attempt: AdminQuizAttempt; question: QuizQuestion; onSaved: (attempt: AdminQuizAttempt) => void }) {
  const grade = attempt.grades[question.id]
  const [marks, setMarks] = useState(String(grade.marks))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const answer = attempt.answers[question.id]
  const text = question.type === 'COMPLETE' ? answer : question.options.find((option) => option.id === answer)?.text ?? 'اختيار اتحذف'
  const value = Number(marks)
  const valid = marks.trim() !== '' && Number.isInteger(value) && value >= 0 && value <= grade.max_marks
  const state = grade.correct ? 'is-correct' : grade.marks > 0 ? 'is-partial' : 'is-wrong'

  async function save(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      onSaved(await gradeAnswer(attempt.id, question.id, value))
    } catch (failure) {
      setError(adminQuizErrorMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form className={`quiz-grade ${state}`} onSubmit={save}>
      <p className="quiz-grade__answer">{text}{grade.edited && <small>عدّلها المشرف</small>}</p>
      {grade.max_marks === 0 ? <small>سؤال بدون درجة</small> : <div className="quiz-grade__marks">
        <label>
          الدرجة
          <input type="number" inputMode="numeric" min={0} max={grade.max_marks} step={1} value={marks} onChange={(event) => setMarks(event.target.value)} />
          من {grade.max_marks}
        </label>
        <button type="submit" className="ghost-button" disabled={saving || !valid || value === grade.marks}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
      </div>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  )
}
