import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAsync } from '../../hooks/useAsync'
import { useAuth } from '../../hooks/useAuth'
import { useCelebrations } from '../../hooks/useCelebrations'
import { useProgress } from '../../hooks/useProgress'
import { useToast } from '../../hooks/useToast'
import { ApiError } from '../../lib/api'
import { marksText, plusPoints } from '../../lib/progressText'
import { getQuiz, quizErrorMessage, submitQuiz } from '../../services/quizService'
import type { Quiz, QuizAttempt, QuizGrade, QuizQuestion, StudentQuiz } from '../../types/quiz'
import { Modal } from '../admin/Modal'
import { BlankText } from './BlankText'
import { QuizAdminPanel } from './QuizAdminPanel'
import { CheckIcon, CrossIcon } from './quizIcons'

// The in-site quiz of a lesson or quiz row: questions to answer, then the score and the right answers.
// Renders `empty` (default nothing) when there is no quiz a student can open there.
// lessonParam: on the playlist page, come back to this lesson (?lesson=) after logging in.
export function QuizPlayer({ videoId, empty = null, lessonParam = true }: { videoId: string; empty?: ReactNode; lessonParam?: boolean }) {
  const { user, loading: authLoading, available } = useAuth()
  const location = useLocation()
  const userId = available ? user?.id ?? null : null
  const isAdmin = user?.role === 'admin'
  const { data, loading, error, reload } = useAsync<StudentQuiz | null>(() => (userId ? getQuiz(videoId) : Promise.resolve(null)), [videoId, userId])
  // What the last submit returned, shown until the next load.
  const [submitted, setSubmitted] = useState<StudentQuiz | null>(null)
  const playerRef = useRef<HTMLDivElement>(null)

  // Right after submitting, go up to the quiz's top so the score is the first thing seen.
  // Waits a moment: the confirm dialog is still closing (it locks the page's scrolling while open).
  // Instant, not smooth: a smooth scroll up a long quiz stops halfway on phones.
  useEffect(() => {
    if (!submitted) return
    const timer = window.setTimeout(() => {
      const player = playerRef.current
      const target = player?.closest<HTMLElement>('.quiz-stage') ?? player
      target?.scrollIntoView({ behavior: 'instant', block: 'start' })
    }, 80)
    return () => window.clearTimeout(timer)
  }, [submitted])

  // Demo mode has no accounts and no quizzes.
  if (!available || authLoading) return null

  if (!userId) {
    const params = new URLSearchParams(location.search)
    if (lessonParam) params.set('lesson', videoId)
    const query = params.toString()
    return (
      <div className="quiz-card quiz-login">
        <span className="quiz-login__icon" aria-hidden="true">📝</span>
        <p>سجّل دخولك عشان تحل الاختبار وتكسب نقط ✨</p>
        <Link className="primary-button" to="/login" state={{ from: query ? `${location.pathname}?${query}` : location.pathname }}>تسجيل الدخول</Link>
      </div>
    )
  }

  const current = submitted?.quiz.video_id === videoId ? submitted : data?.quiz.video_id === videoId ? data : null
  const adminPanel = isAdmin && <QuizAdminPanel videoId={videoId} onChanged={() => { setSubmitted(null); reload() }} />

  let body = null
  if (loading && !current) body = <div className="quiz-card"><div className="skeleton skeleton-line wide" /><div className="skeleton skeleton-line" /></div>
  else if (error && !current) body = <div className="quiz-card"><p className="form-error" role="alert">تعذّر تحميل الاختبار. <button type="button" className="text-link quiz-retry" onClick={reload}>حاول تاني</button></p></div>
  else if (current?.attempt) body = <QuizResult quiz={current.quiz} attempt={current.attempt} />
  else if (current) body = <QuizForm key={current.quiz.id} quiz={current.quiz} onSubmitted={setSubmitted} onStale={() => { setSubmitted(null); reload() }} />

  if (!body && !adminPanel) return empty
  return <div className="quiz-player" ref={playerRef}>{body}{adminPanel}</div>
}

// The API's limit for a typed answer.
const MAX_ANSWER = 200

function QuizForm({ quiz, onSubmitted, onStale }: { quiz: Quiz; onSubmitted: (result: StudentQuiz) => void; onStale: () => void }) {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [confirming, setConfirming] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { applyProgress } = useProgress()
  const { celebrateBadges } = useCelebrations()
  const { showToast } = useToast()
  const answered = quiz.questions.filter((question) => answers[question.id]?.trim()).length
  const total = quiz.questions.length
  const complete = answered === total

  async function send() {
    setSending(true)
    setError(null)
    try {
      const result = await submitQuiz(quiz.id, answers)
      setConfirming(false)
      applyProgress(result.progress)
      showToast(result.points_gained > 0 ? `${plusPoints(result.points_gained)} نقطة 🎉` : 'تم تسليم الاختبار 👏')
      celebrateBadges(result.events.flatMap((event) => (event.type === 'BADGE_EARNED' ? [event.badge] : [])))
      onSubmitted({ quiz: result.quiz, attempt: result.attempt })
    } catch (submitError) {
      setSending(false)
      setConfirming(false)
      setError(quizErrorMessage(submitError))
      // Already submitted elsewhere, or the questions changed: load the quiz again.
      if (submitError instanceof ApiError && (submitError.code === 'ALREADY_SUBMITTED' || submitError.code === 'INVALID_BODY' || submitError.code === 'INCOMPLETE')) onStale()
    }
  }

  return (
    <form className="quiz-card" onSubmit={(event) => { event.preventDefault(); if (complete) setConfirming(true) }}>
      <QuizIntro text={quiz.intro} />
      <ol className="quiz-questions">
        {quiz.questions.map((question, index) => (
          <li key={question.id} className="quiz-question">
            <QuestionTitle question={question} index={index} />
            {question.type === 'COMPLETE' ? (
              <textarea
                className="quiz-answer-input"
                rows={1}
                value={answers[question.id] ?? ''}
                maxLength={MAX_ANSWER}
                placeholder="اكتب إجابتك هنا"
                aria-label={`إجابة السؤال ${index + 1}`}
                autoComplete="off"
                enterKeyHint="done"
                // Enter closes the phone keyboard instead of submitting the whole quiz.
                onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() } }}
                onChange={(event) => { const { value } = event.target; setAnswers((current) => ({ ...current, [question.id]: value })) }}
              />
            ) : <div className="quiz-options" role="radiogroup" aria-label={`السؤال ${index + 1}`}>
              {question.options.map((option) => {
                const selected = answers[question.id] === option.id
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`quiz-option ${selected ? 'is-selected' : ''}`}
                    onClick={() => setAnswers((current) => ({ ...current, [question.id]: option.id }))}
                  >
                    <span className="quiz-option__dot" aria-hidden="true" />
                    <span className="quiz-option__text">{option.text}</span>
                  </button>
                )
              })}
            </div>}
          </li>
        ))}
      </ol>
      <div className="quiz-footer">
        <span className="quiz-footer__count">أجبت {answered} من {total}</span>
        <div className="quiz-footer__bar" aria-hidden="true"><span style={{ width: `${total ? (answered / total) * 100 : 0}%` }} /></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="primary-button quiz-footer__submit" disabled={!complete || sending}>تسليم</button>
        {!complete && <small className="quiz-footer__hint">جاوب على كل الأسئلة عشان تقدر تسلّم</small>}
      </div>
      {confirming && (
        <Modal title="تسليم الاختبار" onClose={() => !sending && setConfirming(false)}>
          <div className="delete-dialog">
            <div className="delete-dialog__icon quiz-confirm__icon" aria-hidden="true">📝</div>
            <p>مش هتقدر تغيّر إجاباتك بعد التسليم.</p>
            <p>متأكد إنك عايز تسلّم؟</p>
            <div className="admin-form__actions">
              <button type="button" className="primary-button" onClick={send} disabled={sending}>{sending ? 'جارٍ التسليم...' : 'نعم، سلّم'}</button>
              <button type="button" className="ghost-button" onClick={() => setConfirming(false)} disabled={sending} autoFocus>لا</button>
            </div>
          </div>
        </Modal>
      )}
    </form>
  )
}

// The quiz's note above the questions: something to read, not to answer.
export function QuizIntro({ text }: { text?: string | null }) {
  if (!text) return null
  return (
    <aside className="quiz-intro" aria-label="قبل ما تبدأ">
      <strong className="quiz-intro__title">قبل ما تبدأ</strong>
      <p>{text}</p>
    </aside>
  )
}

function QuestionTitle({ question, index }: { question: QuizQuestion; index: number }) {
  return (
    <div className="quiz-question__title">
      <span className="quiz-question__number" aria-hidden="true">{index + 1}</span>
      <p><BlankText text={question.text} /> <span className="quiz-question__weight">({marksText(question.weight)})</span></p>
    </div>
  )
}

function encouragement(score: number, max: number): string {
  const ratio = max > 0 ? score / max : 0
  if (ratio >= 1) return 'ممتاز! كل إجاباتك صح 🌟'
  if (ratio >= 0.7) return 'شغل جميل جدًا! استمر كده 👏'
  if (ratio >= 0.4) return 'كويس! راجع الدروس وهتبقى أحسن كمان 💪'
  return 'ولا يهمك، كل مراجعة بتقرّبك أكتر 🌱 ارجع للدروس وجرّب تفتكر'
}

// What the student typed, then the accepted answer unless theirs got full marks.
function TypedResult({ question, answer, grade }: { question: QuizQuestion; answer: string; grade?: QuizGrade }) {
  const correct = !!grade?.correct
  const partial = !!grade && !correct && grade.marks > 0
  return (
    <div className="quiz-options">
      <div className={`quiz-option quiz-option--result is-mine ${correct ? 'is-correct' : partial ? 'is-partial' : 'is-wrong'}`}>
        <span className="quiz-option__mark" aria-hidden="true">{correct || partial ? <CheckIcon /> : <CrossIcon />}</span>
        <span className="quiz-option__text">{answer}<small className="quiz-option__tag">{correct ? 'إجابتك صح' : partial ? 'إجابتك قريبة' : 'إجابتك'}</small></span>
      </div>
      {!correct && question.options[0] && (
        <div className="quiz-option quiz-option--result is-correct">
          <span className="quiz-option__mark" aria-hidden="true"><CheckIcon /></span>
          <span className="quiz-option__text">{question.options[0].text}<small className="quiz-option__tag">الإجابة الصحيحة</small></span>
        </div>
      )}
    </div>
  )
}

function QuizResult({ quiz, attempt }: { quiz: Quiz; attempt: QuizAttempt }) {
  return (
    <div className="quiz-card">
      <div className="quiz-score">
        <strong>درجتك {attempt.score} من {attempt.max_score}</strong>
        {attempt.points > 0 && <span className="quiz-score__points">{plusPoints(attempt.points)} نقطة</span>}
        <p>{encouragement(attempt.score, attempt.max_score)}</p>
      </div>
      <QuizIntro text={quiz.intro} />
      <ol className="quiz-questions">
        {quiz.questions.map((question, index) => {
          const chosen = attempt.answers[question.id]
          const complete = question.type === 'COMPLETE'
          const answered = complete ? chosen !== undefined : question.options.some((option) => option.id === chosen)
          const grade = attempt.grades[question.id]
          return (
            <li key={question.id} className="quiz-question">
              <QuestionTitle question={question} index={index} />
              {complete ? answered && <TypedResult question={question} answer={chosen} grade={grade} /> : <div className="quiz-options">
                {question.options.map((option) => {
                  const mine = option.id === chosen
                  const state = option.is_correct ? 'is-correct' : mine ? 'is-wrong' : ''
                  return (
                    <div key={option.id} className={`quiz-option quiz-option--result ${state} ${mine ? 'is-mine' : ''}`}>
                      <span className="quiz-option__mark" aria-hidden="true">{option.is_correct ? <CheckIcon /> : mine ? <CrossIcon /> : null}</span>
                      <span className="quiz-option__text">
                        {option.text}
                        {mine && <small className="quiz-option__tag">{option.is_correct ? 'إجابتك صح' : 'إجابتك'}</small>}
                        {option.comment && <small className="quiz-option__comment">{option.comment}</small>}
                      </span>
                    </div>
                  )
                })}
              </div>}
              {grade?.edited && <p className="quiz-question__graded">المعلم راجع السؤال ده: درجتك {grade.marks} من {grade.max_marks}</p>}
              {!answered && <p className="quiz-question__note">السؤال ده اتضاف أو اتغيّر بعد ما سلّمت.</p>}
              {question.comment && <p className="quiz-question__comment">💡 {question.comment}</p>}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
