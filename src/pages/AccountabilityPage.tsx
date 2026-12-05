import { useEffect, useState } from 'react'
import { AccountabilityAccess, AccountabilityErrorView, AccountabilityNav, AccountabilitySessionHelp } from '../components/accountability/AccountabilityShell'
import { AccountabilityStreak } from '../components/accountability/AccountabilityStreak'
import { DailyItem } from '../components/accountability/DailyItem'
import { UnsavedNavigation } from '../components/accountability/UnsavedNavigation'
import { useAccountability } from '../hooks/useAccountability'
import { accountabilityDateLabel, arabicNumber, shiftAccountabilityDay } from '../lib/accountabilityDates'
import type { User } from '../types/auth'
import type { AccountabilityItem } from '../types/accountability'

export function AccountabilityPage() { return <AccountabilityAccess>{user => <DailyView key={user.id} user={user} />}</AccountabilityAccess> }
function DailyView({ user }: { user: User }) {
  const a = useAccountability(user.id), day = a.day
  const [excuseItem, setExcuseItem] = useState<AccountabilityItem | null>(null), [reason, setReason] = useState(''), [nextDate, setNextDate] = useState<string | null>(null)
  const [newDay, setNewDay] = useState(false)
  useEffect(() => {
    if (!day) return
    const received = Date.now(), offset = Date.parse(day.server_now) - received
    const tick = () => {
      const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(Date.now() + offset))
      setNewDay(['year', 'month', 'day'].map(k => parts.find(p => p.type === k)!.value).join('-') !== day.today)
    }
    const timer = window.setInterval(tick, 30000); tick(); return () => window.clearInterval(timer)
  }, [day])
  const choose = (date: string) => { if (a.dirty) setNextDate(date); else { setExcuseItem(null); void a.load(date) } }
  const initial = day?.entries.filter(e => e.mode === 'ON_DAY').map(e => e.item_key) ?? []
  const active = day?.catalog.items.filter(i => !i.archived && day.catalog.groups.some(g => g.id === i.group_id && !g.archived)) ?? []
  const projected = day ? day.score.total + active.reduce((sum, i) => sum + (a.draft.includes(i.key) ? i.weight : 0) - (initial.includes(i.key) ? i.weight : 0), 0) : 0
  return <section className="ac-page shell">
    <UnsavedNavigation dirty={a.dirty} save={async () => (await a.save()) || false} />
    <AccountabilityNav capabilities={day?.capabilities} />
    {a.error && <AccountabilityErrorView error={a.error} onRetry={!a.dirty ? () => void a.load(day?.date) : undefined} />}
    {a.sessionExpired && <AccountabilitySessionHelp onResume={() => void a.resumeSession()} />}
    {a.loading && <p role="status">جارٍ تحميل يومك…</p>}
    {!day && !a.loading && <button type="button" onClick={() => void a.load()}>تحميل يومي</button>}
    {day && <>
      <div className="ac-titlebar"><h1>جدول المحاسبة</h1><AccountabilityStreak streak={day.accountability_streak} /></div>
      {day.settings?.paused ? <div className="ac-panel"><p>متابعتك السابقة محذوفة. يمكنك بدء متابعة جديدة عندما ترغب 🌱</p><p>تحتفظ المتابعة بآخر ١٢ شهرًا فقط. أعذارك يراجعها مشرف المتابعة المعيّن ومسؤول البرنامج. تستطيع طلب حذف المتابعة والأعذار ودرجاتها خلال ٧ أيام، مع بقاء حسابك ونقاط حضورك.</p><button className="ac-primary" type="button" disabled={a.saving} onClick={() => void a.run(() => a.client.start())}>ابدأ متابعة جديدة</button></div> : <>
        <div className="ac-date"><strong>{accountabilityDateLabel(day.date)}</strong><small>بتوقيت القاهرة</small></div>
        <div className="ac-days" aria-label="أيام المتابعة">{Array.from({ length: 7 }, (_, n) => shiftAccountabilityDay(day.today, -n)).map(date => <button key={date} type="button" aria-pressed={date === day.date} disabled={a.saving || date < day.settings!.started_on} onClick={() => choose(date)}>{date === day.today ? 'اليوم' : accountabilityDateLabel(date, true)}</button>)}</div>
        {newDay && <div className="ac-alert"><p>بدأ يوم جديد بتوقيت القاهرة. اختياراتك الحالية باقية حتى تحفظها.</p><button type="button" disabled={a.dirty || a.saving} onClick={() => void a.load()}>انتقل لليوم الجديد</button></div>}
        <section className="ac-score" aria-label="درجة اليوم"><div><span>المجموع المحفوظ</span><strong>{arabicNumber(day.score.total)} / ١٠٠</strong></div><p>في يومه {arabicNumber(day.score.on_day)} · استدراك {arabicNumber(day.score.recovery)} · أعذار مقبولة {arabicNumber(day.score.excused)}{day.score.pending > 0 ? ` · معلّق ${arabicNumber(day.score.pending)}` : ''}</p></section>
        {a.dirty && <p className="ac-draft" role="status">تغييرات لم تُحفظ · بعد الحفظ: {arabicNumber(projected)} / ١٠٠</p>}
        {nextDate && <div className="ac-alert"><p>عندك تغييرات لم تُحفظ. احفظها أو تجاهلها قبل الانتقال.</p><div className="ac-actions"><button type="button" disabled={a.saving} onClick={() => { const target = nextDate; setNextDate(null); setExcuseItem(null); void a.load(target) }}>تجاهل وانتقل</button><button type="button" onClick={() => setNextDate(null)}>ابقَ هنا للحفظ</button></div></div>}
        {a.conflict && <div className="ac-alert"><p>تغيّر اليوم في الخادم. مسودتك باقية للمقارنة، ولم تُكتب فوق التحديث.</p><details><summary>قارن العلامات</summary><ul>{active.map(i => <li key={i.key}>{i.label}: مسودتك {a.draft.includes(i.key) ? 'محددة' : 'غير محددة'} · أحدث نسخة {a.conflict!.entries.some(e => e.item_key === i.key) ? 'مسجلة' : a.conflict!.excuses.some(e => e.item_key === i.key && e.status === 'APPROVED') ? 'عذر مقبول' : 'غير مسجلة'}</li>)}</ul></details><button type="button" onClick={() => a.accept(a.conflict!)}>اعتمد أحدث نسخة بدل المسودة</button></div>}
        {excuseItem && <form className="ac-panel" onSubmit={async event => { event.preventDefault(); if (reason.trim() && await a.run(() => a.client.excuse(day.date, excuseItem.key, reason.trim(), day.revision))) setExcuseItem(null) }}><h2>عذر: {excuseItem.label}</h2><p>{accountabilityDateLabel(day.date)} · {user.name || user.username}</p><label className="ac-field">رسالة مختصرة للمشرف<textarea value={reason} maxLength={500} required onChange={e => setReason(e.target.value)} autoFocus /></label><p className="ac-small">يطلع عليها مشرفك المعيّن ومسؤول البرنامج، ضمن آخر ١٢ شهرًا. اكتب القدر اللازم دون تقارير أو تفاصيل غير ضرورية. الدرجة تضاف بعد القبول.</p><div className="ac-actions"><button className="ac-primary" type="submit" disabled={a.saving}>إرسال العذر</button><button type="button" onClick={() => setExcuseItem(null)}>إلغاء</button></div></form>}
        <div className="ac-daily-groups">{day.catalog.groups.filter(g => !g.archived).map(g => <section className="ac-daily-group" key={g.id} aria-label={g.label}><h2>{g.label}</h2><div className={g.layout === 'tiles' ? 'ac-tiles' : 'ac-list'}>{active.filter(i => i.group_id === g.id).map(item => <DailyItem key={item.key} item={item} tile={g.layout === 'tiles'} checked={a.draft.includes(item.key)} entry={day.entries.find(e => e.item_key === item.key)} excuse={day.excuses.find(e => e.item_key === item.key && e.status !== 'WITHDRAWN')} disabled={!day.editable || a.saving || !!a.conflict} onToggle={() => { setExcuseItem(null); a.toggle(item.key) }} onExcuse={() => { if (a.dirty) { setNextDate(day.date); return } setExcuseItem(item); setReason('') }} onWithdraw={() => { if (a.dirty) { setNextDate(day.date); return } const request = day.excuses.find(e => e.item_key === item.key && e.status === 'PENDING')!; void a.run(() => a.client.withdraw(request.id, day.revision)) }} />)}</div></section>)}</div>
        <div className="ac-savebar"><p role="status">{a.saving ? 'جارٍ الحفظ…' : a.dirty ? 'اختياراتك جاهزة للحفظ.' : a.saved ? 'تم حفظ متابعتك ✓' : 'اختياراتك تُحفظ بزر «احفظ يومي».'}</p><button className="ac-primary" type="button" disabled={!day.editable || !a.dirty || a.saving || !!a.conflict} onClick={() => { setExcuseItem(null); void a.save() }}>احفظ يومي</button></div>
        <details className="ac-help"><summary>مساعدة وطريقة التسجيل والخصوصية</summary><p>سجّل ما أديته في يومه. يمكنك تعديل اليوم والستة السابقة. ورد القرآن نحو ٥ دقائق قراءة أو ترديد، وعمل الخير باختيارك دون كتابة تفاصيل. الفرائض تسجيل أداء فقط، والاستدراك لورد القرآن من تبويب «الاستدراك». الدرجة وسيلة متابعة وليست تقديرًا للثواب. «لم يُسجّل» لا يعني أنك لم تؤدِّ العمل.</p><p>نحتفظ بآخر ١٢ شهرًا فقط. يطّلع على أعذارك مشرف المتابعة المعيّن ومسؤول البرنامج. من «طلباتي» يمكنك طلب حذف المتابعة والأعذار ودرجاتها خلال ٧ أيام، مع بقاء حسابك وحضور الدروس.</p></details>
      </>}
    </>}
  </section>
}
