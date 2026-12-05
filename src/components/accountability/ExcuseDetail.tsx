import { useState } from 'react'
import type { AccountabilityExcuse } from '../../types/accountability'
import { accountabilityClient, accountabilityError } from '../../services/accountabilityService'

export function ExcuseDetail({ request, client, admin = false }: { request: AccountabilityExcuse; client: ReturnType<typeof accountabilityClient>; admin?: boolean }) {
  const [detail, setDetail] = useState<AccountabilityExcuse | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(false)
  return <details onToggle={async e => { if (!e.currentTarget.open || detail || loading) return; setLoading(true); try { setDetail(await client.excuseDetail(request.id, admin)); setError('') } catch (error) { setError(accountabilityError(error)) } finally { setLoading(false) } }}><summary>الرسالة والرد وسجل المتابعة</summary>
    {error && <p role="alert">{error}</p>}{loading && <p role="status">جارٍ التحميل…</p>}
    {detail && <><p className="ac-content-text">{detail.reason}</p>{detail.response && <p className="ac-content-text">رد المشرف: {detail.response}</p>}{detail.reviews?.map((r, i) => <p key={i}>قرار {r.to_status === 'APPROVED' ? 'القبول' : 'الرفض'} · {r.reviewer_name} · {new Date(r.created_at).toLocaleDateString('ar-EG', { timeZone: 'Africa/Cairo' })}</p>)}{detail.followups?.map(f => <div className="ac-followup" key={f.id}><p className="ac-content-text">{f.note}</p>{f.agreed_action && <p>اتفقنا على: {f.agreed_action}</p>}<small>{f.author_name}{f.next_review_on ? ` · المتابعة: ${f.next_review_on}` : ''}</small></div>)}</>}
  </details>
}
