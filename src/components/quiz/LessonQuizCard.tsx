import { Link } from 'react-router-dom'

// The lesson's quiz, shown first in its attachments. Opens the quiz page.
export function LessonQuizCard({ to, hidden = false }: { to: string; hidden?: boolean }) {
  return (
    <div className={`attachment-wrap${hidden ? ' is-hidden' : ''}`}>
      <Link className="attachment-card attachment-card--lesson-quiz" to={to}>
        <span className="attachment-icon" aria-hidden="true">📝</span>
        <span className="attachment-copy">
          <strong>اختبار الدرس</strong>
          <small>{hidden && <span className="hidden-badge">مخفي</span>}حل الأسئلة واكسب نقط ✨</small>
        </span>
        <span className="attachment-open" aria-hidden="true">←</span>
      </Link>
    </div>
  )
}
