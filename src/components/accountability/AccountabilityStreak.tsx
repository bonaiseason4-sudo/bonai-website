import { useEffect, useRef, useState } from 'react'
import { arabicNumber } from '../../lib/accountabilityDates'
import type { AccountabilityStreak as Streak } from '../../types/accountability'

export function AccountabilityStreak({ streak }: { streak: Streak }) {
  const [motion, setMotion] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [celebrating, setCelebrating] = useState(false), [announcement, setAnnouncement] = useState('')
  const previous = useRef(streak.current_run), seen = useRef(new Set<string>())
  useEffect(() => {
    const key = `${streak.anchor_date}:${streak.current_run}`
    if (streak.current_run > previous.current && !seen.current.has(key)) {
      seen.current.add(key); setCelebrating(true); setAnnouncement(`شعلتك وصلت إلى ${arabicNumber(streak.current_run)} أيام 🌱`)
    } else if (streak.current_run < previous.current) { setCelebrating(false); setAnnouncement('') }
    previous.current = streak.current_run
    const timer = window.setTimeout(() => setCelebrating(false), 1800)
    return () => window.clearTimeout(timer)
  }, [streak.anchor_date, streak.current_run])
  const next = [1, 3, 7, 14, 30].find(n => n > streak.current_run)
  const unit = streak.current_run <= 2 ? 'يوم' : streak.current_run <= 10 ? 'أيام' : 'يومًا'
  const stage = [1, 3, 7, 14, 30].filter(n => streak.current_run >= n).length
  return <div data-stage={stage} className={`ac-streak${celebrating && motion ? ' ac-streak--celebrate' : ''}`}>
    <details><summary aria-label={`شعلة المحاسبة: ${arabicNumber(streak.current_run)} ${unit}، التفاصيل`}><span className="ac-flame" aria-hidden="true">🔥</span><strong>{arabicNumber(streak.current_run)}</strong><span>{unit}</span></summary>
      <div className="ac-streak-detail"><h2>شعلة المحاسبة</h2><p>حتى اليوم الحالي · مستقلة عن حضور الدروس.</p><p>أطول سلسلة: {arabicNumber(streak.best_run)}{next ? ` · الخطوة القادمة: ${arabicNumber(next)} أيام` : ''}</p><p>تُحسب من آخر ١٢ شهرًا المحتفظ بها. اليوم المكتمل بدرجة ١٠٠ يشمل العذر المقبول واستدراك القرآن لليوم الأصلي.</p><label className="ac-check"><input type="checkbox" checked={motion} onChange={e => setMotion(e.target.checked)} />حركة الشعلة</label></div>
    </details><span className="sr-only" role="status" aria-live="polite">{announcement}</span>
  </div>
}
