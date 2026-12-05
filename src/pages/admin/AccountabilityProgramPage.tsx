import { useCallback, useMemo, useState } from 'react'
import { AccountabilityAccess, AccountabilityErrorView, AccountabilityNav } from '../../components/accountability/AccountabilityShell'
import { useAccountabilityResource } from '../../hooks/useAccountabilityResource'
import { accountabilityClient, accountabilityError, type StaffMember } from '../../services/accountabilityService'

export function AccountabilityProgramPage() { return <AccountabilityAccess>{user => <ProgramView key={user.id} />}</AccountabilityAccess> }
function ProgramView() {
  const client = useMemo(() => accountabilityClient(), [])
  const caps = useAccountabilityResource(useCallback(() => client.capabilities(), [client]))
  const staff = useAccountabilityResource(useCallback(() => client.staff(), [client]))
  const assignments = useAccountabilityResource(useCallback(() => client.assignments(), [client]))
  const deletions = useAccountabilityResource(useCallback(() => client.deletionRequests(), [client]))
  const [student, setStudent] = useState(''), [mentor, setMentor] = useState(''), [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('')
  if (caps.data && !caps.data.program_manager) return <section className="ac-page shell"><AccountabilityErrorView error="هذه الصفحة لمسؤول البرنامج فقط." /></section>
  async function savePermission(member: StaffMember) { setBusy(true); setError(''); try { staff.setData(await client.updateStaff(member)); setMessage('حُفظت صلاحيات المشرف.') } catch (e) { setError(accountabilityError(e)) } finally { setBusy(false) } }
  return <section className="ac-page ac-admin-page shell"><AccountabilityNav capabilities={caps.data ?? undefined} /><h1>إدارة برنامج المحاسبة</h1>{message && <p className="ac-alert" role="status">{message}</p>}{(error || staff.error || assignments.error || deletions.error) && <AccountabilityErrorView error={error || staff.error || assignments.error || deletions.error} onRetry={() => { staff.reload(); assignments.reload(); deletions.reload() }} />}
    <section className="ac-panel"><h2>تعيين مشرف متابعة</h2><form onSubmit={async e => { e.preventDefault(); setBusy(true); setError(''); try { assignments.setData(await client.assign(student, mentor)); setMessage(mentor ? 'أُسندت المتابعة للمشرف المحدد. زالت صلاحية المشرف السابق.' : 'أُلغي تعيين مشرف المتابعة.'); setStudent(''); setMentor('') } catch (e) { setError(accountabilityError(e)) } finally { setBusy(false) } }}><div className="ac-fields"><label className="ac-field">اسم دخول المستخدم<input required value={student} onChange={e => setStudent(e.target.value)} dir="ltr" /></label><label className="ac-field">اسم دخول المشرف (فارغ لإلغاء التعيين)<input value={mentor} onChange={e => setMentor(e.target.value)} dir="ltr" /></label></div><button type="submit" disabled={busy}>حفظ التعيين</button></form>{assignments.data?.map(a => <p key={a.student_id}>{a.student_name} ({a.student_username}) ← {a.mentor_name}</p>)}</section>
    <section className="ac-panel"><h2>صلاحيات إدارة الأوراد</h2><p>تحرير الأوراد ونشرها لا يمنحان قراءة سجل الأعذار. مسؤول البرنامج يستطيع إدارة التعيينات وطلبات الحذف.</p>{staff.data?.map(member => <StaffRow key={`${member.id}:${member.program_manager}:${member.catalog_edit}:${member.catalog_publish}`} member={member} busy={busy} onSave={savePermission} />)}</section>
    <section className="ac-panel"><h2>طلبات حذف المتابعة</h2><p>نفّذ كل طلب خلال ٧ أيام من وصوله. الحذف يشمل المتابعة والأعذار والردود ودرجات المحاسبة، ويترك الحساب وحضور الدروس.</p>{deletions.loading && <p role="status">جارٍ التحميل…</p>}{deletions.data?.length === 0 && <p>لا توجد طلبات حذف معلقة.</p>}{deletions.data?.map(request => <DeletionCard key={request.id} name={request.user_name ?? request.user_id} due={request.due_at} busy={busy} onExecute={async () => { setBusy(true); setError(''); try { await client.executeDeletion(request.id); deletions.reload(); assignments.reload(); setMessage('اكتمل حذف المتابعة والأعذار ودرجاتها. بقي الحساب وحضور الدروس.') } catch (e) { setError(accountabilityError(e)) } finally { setBusy(false) } }} />)}</section>
  </section>
}
function StaffRow({ member, busy, onSave }: { member: StaffMember; busy: boolean; onSave: (m: StaffMember) => void }) {
  const [draft, setDraft] = useState(member)
  return <fieldset className="ac-content-editor" disabled={busy}><legend>{member.name || member.username} · {member.username}</legend>{(['program_manager', 'catalog_edit', 'catalog_publish'] as const).map((key, index) => <label className="ac-check" key={key}><input type="checkbox" checked={!!draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.checked })} />{['مسؤول البرنامج', 'تحرير الأوراد', 'نشر الأوراد'][index]}</label>)}<button type="button" onClick={() => onSave(draft)}>حفظ الصلاحيات</button></fieldset>
}
function DeletionCard({ name, due, busy, onExecute }: { name: string; due: string; busy: boolean; onExecute: () => void }) {
  const [confirm, setConfirm] = useState(false)
  return <article className="ac-content-editor"><h3>{name}</h3><p className={Date.parse(due) < Date.now() ? 'ac-error-text' : ''}>آخر موعد: {new Date(due).toLocaleString('ar-EG', { timeZone: 'Africa/Cairo' })}</p><label className="ac-check"><input type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} />تحققت من الطلب وأؤكد حذف بيانات المحاسبة والأعذار ودرجاتها.</label><button type="button" disabled={!confirm || busy} onClick={onExecute}>نفّذ الحذف</button></article>
}
