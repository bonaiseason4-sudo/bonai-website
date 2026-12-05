import { useCallback, useMemo, useState } from 'react'
import { AccountabilityAccess, AccountabilityErrorView, AccountabilityNav } from '../components/accountability/AccountabilityShell'
import { ExcuseDetail } from '../components/accountability/ExcuseDetail'
import { useAccountabilityResource } from '../hooks/useAccountabilityResource'
import { accountabilityClient, accountabilityError } from '../services/accountabilityService'
import { accountabilityDateLabel } from '../lib/accountabilityDates'
import type { DeletionRequest, ExcuseStatus } from '../types/accountability'

const statusLabel: Record<ExcuseStatus, string> = { PENDING: 'قيد المراجعة', APPROVED: 'عذر مقبول', REJECTED: 'عذر مرفوض', WITHDRAWN: 'طلب مسحوب' }
export function AccountabilityRequestsPage() { return <AccountabilityAccess>{user => <RequestsView key={user.id} />}</AccountabilityAccess> }
function RequestsView() {
  const client = useMemo(() => accountabilityClient(), []), [offset, setOffset] = useState(0)
  const loader = useCallback(() => client.excuses(offset), [client, offset]), r = useAccountabilityResource(loader)
  const deletionLoader = useCallback(() => client.deletion(), [client]), deletion = useAccountabilityResource<DeletionRequest | null>(deletionLoader)
  const [confirm, setConfirm] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState('')
  return <section className="ac-page shell"><AccountabilityNav /><h1>طلباتي</h1><p>تابع قرار المشرف وردّه على عذرك.</p>
    {r.error && <AccountabilityErrorView error={r.error} onRetry={r.reload} />}{r.loading && <p role="status">جارٍ التحميل…</p>}{r.data?.length === 0 && <p>لا توجد طلبات في هذه الصفحة.</p>}
    {r.data?.map(request => <article key={request.id} className="ac-panel"><h2>{request.item_label} · {accountabilityDateLabel(request.local_date)}</h2><p>{statusLabel[request.status]}</p><ExcuseDetail request={request} client={client} /></article>)}
    <div className="ac-actions"><button type="button" disabled={r.loading || offset === 0} onClick={() => setOffset(n => Math.max(0, n - 50))}>الأحدث</button><button type="button" disabled={r.loading || r.data?.length !== 50} onClick={() => setOffset(n => n + 50)}>الأقدم</button></div>
    <details className="ac-panel"><summary>الاحتفاظ ببياناتي وحذفها</summary><p>نحتفظ بآخر ١٢ شهرًا من المتابعة والأعذار والقرارات والردود. يطلع على سجل أعذارك مشرف المتابعة المعيّن ومسؤول البرنامج لمساعدتك.</p><p>طلب الحذف يزيل المتابعة والأعذار ودرجات المحاسبة المرتبطة بها خلال ٧ أيام. يبقى حسابك ونقاط حضور الدروس. بعد التنفيذ تتوقف المتابعة حتى تختار بدءها من جديد.</p>
      {deletion.error && <AccountabilityErrorView error={deletion.error} onRetry={deletion.reload} />}
      {deletion.data?.status === 'PENDING' ? <p>طلب الحذف قيد التنفيذ · الموعد الأقصى: {new Date(deletion.data.due_at).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' })}</p> : <><label className="ac-check"><input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} />أؤكد طلب حذف المتابعة والأعذار ودرجات المحاسبة.</label><button type="button" disabled={!confirm || busy || deletion.loading} onClick={async () => { setBusy(true); try { await client.requestDeletion(); deletion.reload(); setMessage('وصل طلب الحذف إلى مسؤول البرنامج؛ ينفذ خلال ٧ أيام.'); setConfirm(false) } catch (e) { deletion.setError(accountabilityError(e)) } finally { setBusy(false) } }}>أرسل طلب الحذف</button></>}
      {deletion.data?.status === 'COMPLETED' && <p>تم تنفيذ طلب الحذف السابق.</p>}{message && <p role="status">{message}</p>}
    </details>
  </section>
}
