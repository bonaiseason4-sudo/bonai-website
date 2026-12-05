import { useCallback, useMemo, useState } from 'react'
import { AccountabilityAccess, AccountabilityErrorView, AccountabilityNav } from '../components/accountability/AccountabilityShell'
import { useAccountabilityResource } from '../hooks/useAccountabilityResource'
import { accountabilityClient, accountabilityError } from '../services/accountabilityService'
import { accountabilityDateLabel, arabicNumber } from '../lib/accountabilityDates'

export function AccountabilityRecoveryPage() { return <AccountabilityAccess>{user => <RecoveryView key={user.id} />}</AccountabilityAccess> }
function RecoveryView() {
  const client = useMemo(() => accountabilityClient(), []), loader = useCallback(() => client.recovery(), [client])
  const resource = useAccountabilityResource(loader)
  const [confirmed, setConfirmed] = useState<string | null>(null), [busy, setBusy] = useState(false), [message, setMessage] = useState('')
  return <section className="ac-page shell"><AccountabilityNav /><h1>الاستدراك</h1><p>ارجع وكمل وردك 🌱 · الدرجة تُحسب لليوم الأصلي، ولا تغيّر درجة اليوم الحالي.</p>
    {message && <p className="ac-alert" role="status">{message}</p>}{resource.error && <AccountabilityErrorView error={resource.error} onRetry={resource.reload} />}{resource.loading && <p role="status">جارٍ تحميل الأوراد…</p>}
    {resource.data?.length === 0 && <p>لا توجد أوراد قرآن متاحة للاستدراك الآن.</p>}
    {resource.data?.map(item => <article className="ac-panel" key={item.original_date}><h2>{item.label} · {accountabilityDateLabel(item.original_date)}</h2><p>{arabicNumber(item.weight)} درجة · آخر موعد {accountabilityDateLabel(item.deadline)}</p>
      {item.pending_excuse && <p>عذرك قيد المراجعة. تأكيد الاستدراك يسحب الطلب المعلّق.</p>}
      {!item.recovered && <label className="ac-check"><input type="checkbox" checked={confirmed === item.original_date} onChange={e => setConfirmed(e.target.checked ? item.original_date : null)} />أؤكد أنني أديت وردًا مستقلًا لهذا اليوم، غير ورد اليوم الحالي.</label>}
      <button className={item.recovered ? '' : 'ac-primary'} type="button" disabled={busy || !item.recovered && confirmed !== item.original_date} onClick={async () => { setBusy(true); setMessage(''); try { const result = await client.recover(item.original_date, item.revision, item.recovered); setMessage(item.recovered ? 'أُلغي تسجيل الاستدراك وأُعيد حساب اليوم الأصلي.' : `أُضيفت درجة الورد لليوم الأصلي. مجموعه الآن ${arabicNumber(result.score.total)}/١٠٠.`); setConfirmed(null); resource.reload() } catch (e) { resource.setError(accountabilityError(e)) } finally { setBusy(false) } }}>{item.recovered ? 'إلغاء استدراك سُجّل بالخطأ' : 'تأكيد الاستدراك'}</button>
    </article>)}
  </section>
}
