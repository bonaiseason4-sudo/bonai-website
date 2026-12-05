import type { Request, Response } from 'express'
import { db } from '../config/db'
import { AccountabilityError, insist, text } from '../lib/accountability.ts'
import { AccountabilityStore } from '../models/accountability.model.ts'
import { AccountabilityService } from '../services/accountability.service.ts'
import type { UserRow } from '../models/user.model'

export const accountabilityStore = new AccountabilityStore(db)
export const accountabilityService = new AccountabilityService(accountabilityStore)
type Handler = (req: Request, res: Response, actor: UserRow) => Promise<unknown>
// Do not log user-entered reasons, follow-up notes or D1 parameter values on errors.
export function accountabilityAction(handler: Handler) {
  return async (req: Request, res: Response) => {
    try { res.json(await handler(req, res, res.locals.user as UserRow)) }
    catch (error) {
      if (error instanceof AccountabilityError) res.status(error.status).json({ error: error.message, code: error.code })
      else { console.error('Accountability operation failed'); res.status(500).json({ error: 'تعذر إتمام العملية. أعد تحميل أحدث نسخة وحاول مرة أخرى.', code: 'INTERNAL_ERROR' }) }
    }
  }
}
export async function staffList(actor: UserRow) {
  await accountabilityService.permission(actor, 'program_manager')
  return accountabilityStore.all('SELECT u.id,u.username,u.name,coalesce(p.program_manager,0) program_manager,coalesce(p.catalog_edit,0) catalog_edit,coalesce(p.catalog_publish,0) catalog_publish FROM users u LEFT JOIN accountability_staff_permissions p ON p.user_id=u.id WHERE u.role=\'admin\' ORDER BY u.username')
}
export async function staffUpdate(actor: UserRow, body: Record<string, unknown>) {
  await accountabilityService.permission(actor, 'program_manager')
  const username = text(body.username, 50, true)
  const target = await accountabilityStore.first<{ id: string }>("SELECT id FROM users WHERE username=? COLLATE NOCASE AND role='admin'", username)
  insist(target, 'NOT_FOUND', 'لا يوجد حساب مشرف بهذا الاسم.', 404)
  for (const key of ['program_manager', 'catalog_edit', 'catalog_publish']) insist(typeof body[key] === 'boolean', 'INVALID_VALUE', 'راجع الصلاحيات.')
  // Keep the caller able to administer the program; another manager may revoke them.
  insist(target.id !== actor.id || body.program_manager, 'INVALID_VALUE', 'لا يمكنك سحب صلاحية مسؤول البرنامج من حسابك الحالي.')
  await accountabilityStore.statement('INSERT INTO accountability_staff_permissions VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET program_manager=excluded.program_manager,catalog_edit=excluded.catalog_edit,catalog_publish=excluded.catalog_publish', target.id, +Boolean(body.program_manager), +Boolean(body.catalog_edit), +Boolean(body.catalog_publish)).run()
  await accountabilityStore.log(actor.id, target.id, 'STAFF_PERMISSION', accountabilityService.clock())
  return staffList(actor)
}
export async function assignments(actor: UserRow) {
  const p = await accountabilityStore.capabilities(actor.id)
  insist(p.program_manager || p.mentor, 'FORBIDDEN', 'لا توجد صلاحية متابعة.', 403)
  return accountabilityStore.all(`SELECT a.student_id,a.mentor_id,coalesce(s.name,s.username) student_name,s.username student_username,coalesce(m.name,m.username) mentor_name FROM accountability_mentor_assignments a JOIN users s ON s.id=a.student_id JOIN users m ON m.id=a.mentor_id ${p.program_manager ? '' : 'WHERE a.mentor_id=?'} ORDER BY a.assigned_at DESC`, ...(p.program_manager ? [] : [actor.id]))
}
export async function assign(actor: UserRow, body: Record<string, unknown>) {
  await accountabilityService.permission(actor, 'program_manager')
  const student = await accountabilityStore.first<{ id: string }>('SELECT id FROM users WHERE username=? COLLATE NOCASE', text(body.student_username, 50, true))
  insist(student, 'NOT_FOUND', 'حساب المستخدم غير موجود.', 404)
  if (body.mentor_username === '') await accountabilityStore.statement('DELETE FROM accountability_mentor_assignments WHERE student_id=?', student.id).run()
  else {
    const mentor = await accountabilityStore.first<{ id: string }>("SELECT id FROM users WHERE username=? COLLATE NOCASE AND role='admin'", text(body.mentor_username, 50, true))
    insist(mentor && mentor.id !== student.id, 'INVALID_VALUE', 'اختر حساب مشرف آخر للمتابعة.')
    await accountabilityStore.statement('INSERT INTO accountability_mentor_assignments VALUES(?,?,?,?) ON CONFLICT(student_id) DO UPDATE SET mentor_id=excluded.mentor_id,assigned_by=excluded.assigned_by,assigned_at=excluded.assigned_at', student.id, mentor.id, actor.id, accountabilityService.clock()).run()
  }
  await accountabilityStore.log(actor.id, student.id, 'MENTOR_ASSIGNMENT', accountabilityService.clock())
  return assignments(actor)
}
