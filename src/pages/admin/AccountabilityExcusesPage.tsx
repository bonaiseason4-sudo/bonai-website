import { useCallback, useMemo, useState } from 'react'
import { AccountabilityAccess, AccountabilityErrorView, AccountabilityNav } from '../../components/accountability/AccountabilityShell'
import { ExcuseDetail } from '../../components/accountability/ExcuseDetail'
import { useAccountabilityResource } from '../../hooks/useAccountabilityResource'
import { accountabilityClient, accountabilityError } from '../../services/accountabilityService'
import { accountabilityDateLabel } from '../../lib/accountabilityDates'
import type { AccountabilityExcuse } from '../../types/accountability'

export function AccountabilityExcusesPage() { return <AccountabilityAccess>{user => <InboxView key={user.id} />}</AccountabilityAccess> }
function InboxView() {
  const client = useMemo(() => accountabilityClient(), []), [student, setStudent] = useState(''), [offset, setOffset] = useState(0)
  const caps = useAccountabilityResource(useCallback(() => client.capabilities(), [client]))
  const assignments = useAccountabilityResource(useCallback(() => client.assignments(), [client]))
  const r = useAccountabilityResource(useCallback(() => client.inbox(student, offset), [client, student, offset]))
  const [message, setMessage] = useState(''), [refresh, setRefresh] = useState(0)
  return <section className="ac-page ac-admin-page shell"><AccountabilityNav capabilities={caps.data ?? undefined} /><h1>متابعة الأعذار</h1><p>آخر ١٢ شهرًا · لفهم التعثّر والاتفاق على مساعدة عملية.</p>
    {message && <p role="status" className="ac-alert">{message}</p>}{r.error && <AccountabilityErrorView error={r.error} onRetry={r.reload} />}
    <label className="ac-field">سجل المستخدم<select value={student} onChange={e => { setStudent(e.target.value); setOffset(0) }}><option value="">كل الطلبات المسموح لي بها</option>{assignments.data?.map(a => <option value={a.student_id} key={a.student_id}>{a.student_name}</option>)}</select></label>
    {r.loading && <p role="status">جارٍ التحميل…</p>}{r.data?.length === 0 && <p>لا توجد طلبات في هذه الصفحة.</p>}
    {r.data?.map(request => <ReviewCard key={`${request.id}:${request.revision}:${refresh}`} request={request} client={client} onDone={text => { setMessage(text); setRefresh(n => n + 1); r.reload() }} onError={r.setError} />)}
    <div className="ac-actions"><button type="button" disabled={r.loading || offset === 0} onClick={() => setOffset(n => Math.max(0, n - 50))}>الأحدث</button><button type="button" disabled={r.loading || r.data?.length !== 50} onClick={() => setOffset(n => n + 50)}>الأقدم</button></div>
  </section>
}
function ReviewCard({ request, client, onDone, onError }: { request: AccountabilityExcuse; client: ReturnType<typeof accountabilityClient>; onDone: (message: string) => void; onError: (message: string) => void }) {
  const [response, setResponse] = useState(''), [note, setNote] = useState(''), [agreed, setAgreed] = useState(''), [next, setNext] = useState(''), [busy, setBusy] = useState(false)
  const statuses = { PENDING: 'قيد المراجعة', APPROVED: 'عذر مقبول', REJECTED: 'عذر مرفوض', WITHDRAWN: 'طلب مسحوب' }
  async function decision(value: 'APPROVED' | 'REJECTED') {
    setBusy(true)
    try { await client.decide(request.id, value, response, request.revision); onDone(value === 'APPROVED' ? 'قُبل العذر واحتُسب وزن البند لليوم الأصلي مرة واحدة.' : 'رُفض العذر دون إضافة درجة.') } catch (e) { onError(accountabilityError(e)) } finally { setBusy(false) }
  }
  return <article className="ac-panel"><h2>{request.user_name} · {request.item_label}</h2><p>{accountabilityDateLabel(request.local_date)} · {statuses[request.status]}</p><p className="ac-content-text">{request.reason}</p>
    <ExcuseDetail request={request} client={client} admin />
    {request.status === 'PENDING' && <><label className="ac-field">رد المشرف (اختياري)<textarea value={response} maxLength={500} onChange={e => setResponse(e.target.value)} /></label><div className="ac-actions"><button type="button" className="ac-primary" disabled={busy} onClick={() => void decision('APPROVED')}>قبول العذر</button><button type="button" disabled={busy} onClick={() => void decision('REJECTED')}>رفض العذر</button></div></>}
    <details><summary>أضف ملاحظة متابعة</summary><form onSubmit={async event => { event.preventDefault(); setBusy(true); try { await client.followup(request.id, note, agreed, next); onDone('حُفظت ملاحظة المتابعة.'); setNote(''); setAgreed(''); setNext('') } catch (e) { onError(accountabilityError(e)) } finally { setBusy(false) } }}><label className="ac-field">ماذا ذكر المستخدم وما الذي لاحظته معه؟<textarea required maxLength={500} value={note} onChange={e => setNote(e.target.value)} /></label><label className="ac-field">خطوة اتفقتما عليها<input maxLength={500} value={agreed} onChange={e => setAgreed(e.target.value)} /></label><label className="ac-field">موعد المتابعة (اختياري)<input type="date" value={next} onChange={e => setNext(e.target.value)} /></label><p className="ac-small">اكتب ما يساعد المستخدم، دون استنتاج تشخيص أو حكم على نيته. تظهر له ملاحظتك.</p><button type="submit" disabled={busy}>حفظ المتابعة</button></form></details>
  </article>
}
