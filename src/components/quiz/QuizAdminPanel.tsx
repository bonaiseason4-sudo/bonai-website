import { useId, useState, type FormEvent } from 'react'
import { useAsync } from '../../hooks/useAsync'
import { marksText } from '../../lib/progressText'
import { adminQuizErrorMessage, createQuiz, deleteQuestion, getAdminQuiz, saveQuestion, setQuizActive, updateQuiz } from '../../services/quizService'
import type { Quiz, QuizQuestion, QuizQuestionType } from '../../types/quiz'
import { AddTile } from '../admin/AddTile'
import { AdminMenu } from '../admin/AdminMenu'
import { Modal } from '../admin/Modal'
import { BlankText } from './BlankText'
import { QuizSubmissions } from './QuizSubmissions'
import { CheckIcon } from './quizIcons'

const MIN_OPTIONS = 2
const MAX_OPTIONS = 6
const MAX_WEIGHT = 100
const MAX_ANSWERS = 10
const MAX_ANSWER = 200
const BLANK = '_____'

type Dialog = { mode: 'intro' } | { mode: 'create' } | { mode: 'edit'; question: QuizQuestion } | { mode: 'delete'; question: QuizQuestion } | null

// Admins only: create the quiz of a lesson or quiz row, manage its questions (with the right answers visible)
// and show or hide it for students.
export function QuizAdminPanel({ videoId, onChanged }: { videoId: string; onChanged: () => void }) {
  const { data: quiz, loading, error, reload } = useAsync(() => getAdminQuiz(videoId), [videoId])
  const [dialog, setDialog] = useState<Dialog>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)
  const [showSubmissions, setShowSubmissions] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [toggleError, setToggleError] = useState<string | null>(null)
  const current = quiz?.video_id === videoId ? quiz : null

  function changed() {
    setDialog(null)
    reload()
    onChanged()
  }

  async function handleCreate() {
    setCreating(true)
    setCreateError(null)
    try {
      await createQuiz(videoId)
      changed()
    } catch (failure) {
      setCreateError(adminQuizErrorMessage(failure))
    } finally {
      setCreating(false)
    }
  }

  async function handleToggle(quizId: string, isActive: boolean) {
    setToggling(true)
    setToggleError(null)
    try {
      await setQuizActive(quizId, isActive)
      changed()
    } catch (failure) {
      setToggleError(adminQuizErrorMessage(failure))
    } finally {
      setToggling(false)
    }
  }

  if (loading && !current) return null
  if (error && !current) return <p className="form-error" role="alert">تعذّر تحميل أسئلة الاختبار للمشرف.</p>

  if (!current) {
    return (
      <div className="quiz-admin">
        <AddTile label={creating ? 'جارٍ الإنشاء...' : 'إنشاء اختبار'} onClick={() => !creating && handleCreate()} />
        {createError && <p className="form-error" role="alert">{createError}</p>}
      </div>
    )
  }

  const nextSort = current.questions.reduce((max, question) => Math.max(max, (question.sort_order ?? 0) + 1), 1)
  const shown = current.is_active !== false
  return (
    <section className="quiz-admin" aria-label="إدارة الاختبار">
      <div className="quiz-admin__heading">
        <strong>إدارة الاختبار</strong>
        <span>{current.questions.length} {current.questions.length === 1 ? 'سؤال' : 'أسئلة'} · للمشرفين فقط</span>
      </div>
      <div className={`quiz-admin__visibility ${shown ? 'is-shown' : ''}`}>
        <span>{shown ? (current.questions.length ? 'ظاهر للطلاب' : 'ظاهر، لكن الطلاب مش هيشوفوه لحد ما تضيف أسئلة') : 'مخفي عن الطلاب'}</span>
        <button type="button" className="ghost-button" onClick={() => handleToggle(current.id, !shown)} disabled={toggling}>
          {toggling ? 'جارٍ الحفظ...' : shown ? 'إخفاء' : 'إظهار للطلاب'}
        </button>
      </div>
      {toggleError && <p className="form-error" role="alert">{toggleError}</p>}
      <div className="quiz-admin__intro">
        <div>
          <span>مقدمة الاختبار</span>
          <p className={current.intro ? '' : 'is-empty'}>{current.intro || 'مفيش مقدمة. ممكن تكتب شرح لكلمة أو تنبيه يظهر فوق الأسئلة.'}</p>
        </div>
        <button type="button" className="ghost-button" onClick={() => setDialog({ mode: 'intro' })}>{current.intro ? 'تعديل' : 'إضافة مقدمة'}</button>
      </div>
      {current.questions.length === 0 && <p className="quiz-admin__empty">الاختبار فاضي، ضيف الأسئلة وبعدين اضغط «إظهار للطلاب».</p>}
      <ol className="quiz-admin__list">
        {current.questions.map((question, index) => (
          <li key={question.id} className="quiz-admin__item">
            <div className="quiz-admin__item-head">
              <p><b>{index + 1}.</b> <BlankText text={question.text} /> {question.type === 'COMPLETE' && <span className="quiz-admin__type">أكمل</span>} <span className="quiz-question__weight">({marksText(question.weight)})</span></p>
              <AdminMenu label={question.text} onEdit={() => setDialog({ mode: 'edit', question })} onDelete={() => setDialog({ mode: 'delete', question })} />
            </div>
            <ul>
              {question.options.map((option) => (
                <li key={option.id} className={option.is_correct ? 'is-correct' : ''}>
                  {option.is_correct && <CheckIcon size={14} />} {option.text}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <AddTile label="إضافة سؤال" onClick={() => setDialog({ mode: 'create' })} />
      <button type="button" className="ghost-button" aria-expanded={showSubmissions} onClick={() => setShowSubmissions((shown) => !shown)}>
        {showSubmissions ? 'إخفاء إجابات الطلاب' : 'إجابات الطلاب وتعديل الدرجات'}
      </button>
      {showSubmissions && <QuizSubmissions quiz={current} onGraded={onChanged} />}
      {dialog?.mode === 'intro' && <IntroDialog quiz={current} onClose={() => setDialog(null)} onDone={changed} />}
      {dialog?.mode === 'delete' && <DeleteQuestionDialog question={dialog.question} onClose={() => setDialog(null)} onDone={changed} />}
      {(dialog?.mode === 'create' || dialog?.mode === 'edit') && (
        <QuestionDialog
          key={dialog.mode === 'edit' ? dialog.question.id : 'new'}
          quizId={current.id}
          question={dialog.mode === 'edit' ? dialog.question : undefined}
          defaultSort={nextSort}
          onClose={() => setDialog(null)}
          onDone={changed}
        />
      )}
    </section>
  )
}

const MAX_INTRO = 2000

function IntroDialog({ quiz, onClose, onDone }: { quiz: Quiz; onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState(quiz.intro ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hintId = useId()

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    try {
      await updateQuiz(quiz.id, { intro: text.trim() || null })
      onDone()
    } catch (failure) {
      setError(adminQuizErrorMessage(failure))
      setSaving(false)
    }
  }

  return (
    <Modal title="مقدمة الاختبار" onClose={() => !saving && onClose()}>
      <form className="admin-form" onSubmit={handleSubmit}>
        <label className="field">
          <span>النص</span>
          <textarea rows={5} value={text} maxLength={MAX_INTRO} aria-describedby={hintId} onChange={(event) => setText(event.target.value)} />
          <small className="field__hint" id={hintId}>بتظهر فوق الأسئلة في مكان واضح، ومش سؤال. سيبها فاضية لو مش محتاجها.</small>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-form__actions">
          <button type="submit" className="primary-button" disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
          <button type="button" className="ghost-button" onClick={onClose} disabled={saving}>إلغاء</button>
        </div>
      </form>
    </Modal>
  )
}

interface OptionDraft {
  key: string
  id?: string
  text: string
  comment: string
  is_correct: boolean
}

let draftKeys = 0
const newOption = (): OptionDraft => ({ key: `new-${++draftKeys}`, text: '', comment: '', is_correct: false })

function QuestionDialog({ quizId, question, defaultSort, onClose, onDone }: { quizId: string; question?: QuizQuestion; defaultSort: number; onClose: () => void; onDone: () => void }) {
  const radioName = useId()
  // Fixed once the question exists: students' saved answers depend on it.
  const [type, setType] = useState<QuizQuestionType>(question?.type ?? 'MCQ')
  const complete = type === 'COMPLETE'
  const [text, setText] = useState(question?.text ?? '')
  const [comment, setComment] = useState(question?.comment ?? '')
  const [weight, setWeight] = useState(String(question?.weight ?? 1))
  const [sortOrder, setSortOrder] = useState(String(question?.sort_order ?? defaultSort))
  const [options, setOptions] = useState<OptionDraft[]>(() =>
    question ? question.options.map((option) => ({ key: option.id, id: option.id, text: option.text, comment: option.comment ?? '', is_correct: option.is_correct === true })) : [newOption(), newOption()],
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const update = (key: string, change: Partial<OptionDraft>) => setOptions((list) => list.map((option) => (option.key === key ? { ...option, ...change } : option)))
  const markCorrect = (key: string) => setOptions((list) => list.map((option) => ({ ...option, is_correct: option.key === key })))

  function changeType(next: QuizQuestionType) {
    if (next === type) return
    setType(next)
    setError(null)
    setOptions(next === 'COMPLETE' ? [newOption()] : [newOption(), newOption()])
  }

  function validate(): string | null {
    if (!text.trim()) return 'اكتب نص السؤال.'
    const weightNumber = Number(weight)
    if (!Number.isInteger(weightNumber) || weightNumber < 0 || weightNumber > MAX_WEIGHT) return `الدرجة لازم تكون رقم صحيح من 0 لـ ${MAX_WEIGHT}.`
    const order = sortOrder.trim() === '' ? 0 : Number(sortOrder)
    if (!Number.isInteger(order) || order < 0) return 'الترتيب لازم يكون رقم صحيح 0 أو أكتر.'
    if (complete) {
      if ((text.match(/_{3,}/g) ?? []).length > 1) return 'السؤال فيه أكتر من فراغ. خلّي فراغ واحد بس.'
      if (options.some((option) => !option.text.trim())) return 'اكتب الإجابة الصحيحة أو احذف الفاضي.'
      return null
    }
    if (options.length < MIN_OPTIONS || options.length > MAX_OPTIONS) return `السؤال محتاج من ${MIN_OPTIONS} لـ ${MAX_OPTIONS} اختيارات.`
    if (options.some((option) => !option.text.trim())) return 'اكتب نص كل الاختيارات أو احذف الفاضي.'
    if (new Set(options.map((option) => option.text.trim())).size !== options.length) return 'في اختيارين بنفس النص.'
    if (options.filter((option) => option.is_correct).length !== 1) return 'اختار الإجابة الصحيحة (واحدة بس).'
    return null
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const invalid = validate()
    if (invalid) return setError(invalid)
    setSaving(true)
    setError(null)
    try {
      await saveQuestion(
        quizId,
        {
          type,
          text: text.trim(),
          comment: comment.trim() || null,
          weight: Number(weight),
          sort_order: sortOrder.trim() === '' ? 0 : Number(sortOrder),
          options: options.map((option) => ({ id: option.id, text: option.text.trim(), comment: option.comment.trim() || null, is_correct: option.is_correct })),
        },
        question?.id,
      )
      onDone()
    } catch (failure) {
      setError(adminQuizErrorMessage(failure))
      setSaving(false)
    }
  }

  return (
    <Modal title={question ? 'تعديل السؤال' : 'إضافة سؤال'} onClose={onClose}>
      <form className="admin-form quiz-question-form" onSubmit={handleSubmit}>
        {!question && (
          <div className="quiz-type" role="radiogroup" aria-label="نوع السؤال">
            {([['MCQ', 'اختياري'], ['COMPLETE', 'أكمل']] as const).map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={type === value} className={type === value ? 'is-selected' : ''} onClick={() => changeType(value)}>{label}</button>
            ))}
          </div>
        )}
        <label className="field">
          <span>نص السؤال<b className="field__required"> *</b></span>
          <textarea rows={2} value={text} required onChange={(event) => setText(event.target.value)} />
          {complete && <small className="field__hint">مكان الفراغ يتكتب {BLANK}، مثال: أول الخلفاء الراشدين هو {BLANK}</small>}
        </label>
        {complete && !/_{3,}/.test(text) && (
          <button type="button" className="ghost-button quiz-question-form__blank" onClick={() => setText((value) => `${value.trimEnd()} ${BLANK}`.trimStart())}>+ إضافة الفراغ</button>
        )}
        <div className="quiz-question-form__row">
          <label className="field">
            <span>الدرجة<b className="field__required"> *</b></span>
            <input type="number" min={0} max={MAX_WEIGHT} step={1} value={weight} required onChange={(event) => setWeight(event.target.value)} />
            <small className="field__hint">0 = بدون درجة</small>
          </label>
          <label className="field">
            <span>الترتيب</span>
            <input type="number" min={0} step={1} value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} />
          </label>
        </div>

        {complete ? <fieldset className="quiz-question-form__options">
          <legend>الإجابات المقبولة</legend>
          <small className="field__hint">الأولى هي اللي هتظهر للطالب بعد التسليم. التشكيل والهمزات و(ة/ه) و(ى/ي) مش بيفرقوا في التصحيح.</small>
          {options.map((option, index) => (
            <div key={option.key} className="quiz-accepted">
              <input type="text" value={option.text} maxLength={MAX_ANSWER} placeholder={index === 0 ? 'الإجابة الصحيحة' : 'إجابة تانية مقبولة'} aria-label={index === 0 ? 'الإجابة الصحيحة' : `إجابة مقبولة ${index + 1}`} onChange={(event) => update(option.key, { text: event.target.value })} />
              {options.length > 1 && <button type="button" className="quiz-option-draft__remove" onClick={() => setOptions((list) => list.filter((item) => item.key !== option.key))} aria-label={`حذف الإجابة ${index + 1}`}>حذف</button>}
            </div>
          ))}
          {options.length < MAX_ANSWERS && <button type="button" className="ghost-button quiz-question-form__add" onClick={() => setOptions((list) => [...list, newOption()])}>+ إجابة تانية مقبولة</button>}
        </fieldset> : <fieldset className="quiz-question-form__options">
          <legend>الاختيارات (علّم الإجابة الصحيحة)</legend>
          {options.map((option, index) => (
            <div key={option.key} className={`quiz-option-draft ${option.is_correct ? 'is-correct' : ''}`}>
              <div className="quiz-option-draft__head">
                <label className="quiz-option-draft__correct">
                  <input type="radio" name={radioName} checked={option.is_correct} onChange={() => markCorrect(option.key)} />
                  <span>{option.is_correct ? 'الإجابة الصحيحة' : 'صحيحة؟'}</span>
                </label>
                <button type="button" className="quiz-option-draft__remove" onClick={() => setOptions((list) => list.filter((item) => item.key !== option.key))} disabled={options.length <= MIN_OPTIONS} aria-label={`حذف الاختيار ${index + 1}`}>حذف</button>
              </div>
              <input className="quiz-option-draft__text" value={option.text} placeholder={`الاختيار ${index + 1}`} aria-label={`نص الاختيار ${index + 1}`} onChange={(event) => update(option.key, { text: event.target.value })} />
              <input className="quiz-option-draft__comment" value={option.comment} placeholder="تعليق على الاختيار (اختياري)" aria-label={`تعليق الاختيار ${index + 1}`} onChange={(event) => update(option.key, { comment: event.target.value })} />
            </div>
          ))}
          {options.length < MAX_OPTIONS && <button type="button" className="ghost-button quiz-question-form__add" onClick={() => setOptions((list) => [...list, newOption()])}>+ إضافة اختيار</button>}
        </fieldset>}

        <label className="field">
          <span>تعليق يظهر بعد التسليم</span>
          <textarea rows={2} value={comment} onChange={(event) => setComment(event.target.value)} />
          <small className="field__hint">اختياري: شرح قصير للإجابة الصحيحة.</small>
        </label>

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-form__actions">
          <button type="submit" className="primary-button" disabled={saving}>{saving ? 'جارٍ الحفظ...' : 'حفظ'}</button>
          <button type="button" className="ghost-button" onClick={onClose}>إلغاء</button>
        </div>
      </form>
    </Modal>
  )
}

function DeleteQuestionDialog({ question, onClose, onDone }: { question: QuizQuestion; onClose: () => void; onDone: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    setError(null)
    try {
      await deleteQuestion(question.id)
      onDone()
    } catch (failure) {
      setError(adminQuizErrorMessage(failure))
      setDeleting(false)
    }
  }

  return (
    <Modal title="حذف السؤال" onClose={onClose} tone="danger">
      <div className="delete-dialog">
        <div className="delete-dialog__icon" aria-hidden="true">🗑️</div>
        <p>هل أنت متأكد من حذف <strong>«{question.text}»</strong>؟</p>
        <p className="delete-dialog__warning">درجات الطلاب اللي سلّموا قبل كده مش هتتغير. لا يمكن التراجع عن هذا.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="admin-form__actions">
          <button type="button" className="danger-button" onClick={handleDelete} disabled={deleting}>{deleting ? 'جارٍ الحذف...' : 'نعم، احذف'}</button>
          <button type="button" className="ghost-button" onClick={onClose} autoFocus>إلغاء</button>
        </div>
      </div>
    </Modal>
  )
}
