import { Router } from 'express'
import { accountabilityAction as action, accountabilityService as service, accountabilityStore as store, assign, assignments, staffList, staffUpdate } from '../controllers/accountability.controller'
import { requireAuth } from '../middleware/auth'
import { insist, revision } from '../lib/accountability.ts'

export const accountabilityRoutes = Router()
accountabilityRoutes.use(requireAuth)
accountabilityRoutes.get('/capabilities', action(async (_req, _res, actor) => store.capabilities(actor.id)))
accountabilityRoutes.post('/start', action(async (req, _res, actor) => { insist(req.body?.confirmed === true, 'INVALID_VALUE', 'أكد بدء المتابعة.'); return service.start(actor, req.body?.first_visit === true) }))
accountabilityRoutes.get('/day', action(async (req, _res, actor) => service.day(actor, String(req.query.date || service.today()))))
accountabilityRoutes.get('/history', action(async (req, _res, actor) => service.history(actor, String(req.query.from), String(req.query.to))))
accountabilityRoutes.patch('/day/:date', action(async (req, _res, actor) => service.save(actor, String(req.params.date), req.body ?? {})))
accountabilityRoutes.get('/excuses', action(async (req, _res, actor) => service.listExcuses(actor, false, undefined, offset(req.query.offset))))
accountabilityRoutes.post('/excuses', action(async (req, _res, actor) => service.submitExcuse(actor, req.body ?? {})))
accountabilityRoutes.get('/excuses/:id', action(async (req, _res, actor) => service.readExcuse(actor, String(req.params.id))))
accountabilityRoutes.post('/excuses/:id/withdraw', action(async (req, _res, actor) => service.withdraw(actor, String(req.params.id), req.body?.expected_revision)))
accountabilityRoutes.get('/recovery', action(async (_req, _res, actor) => service.recovery(actor)))
accountabilityRoutes.post('/recovery', action(async (req, _res, actor) => service.recover(actor, req.body ?? {})))
accountabilityRoutes.post('/recovery/undo', action(async (req, _res, actor) => service.recover(actor, req.body ?? {}, true)))
accountabilityRoutes.get('/deletion-request', action(async (_req, _res, actor) => store.deletion(actor.id)))
accountabilityRoutes.post('/deletion-requests', action(async (req, _res, actor) => { insist(req.body?.confirmed === true, 'INVALID_VALUE', 'أكد حذف المتابعة والأعذار ودرجات المحاسبة.'); return service.requestDeletion(actor) }))

export const accountabilityAdminRoutes = Router()
accountabilityAdminRoutes.use(requireAuth)
accountabilityAdminRoutes.get('/excuses', action(async (req, _res, actor) => service.listExcuses(actor, true, typeof req.query.student_id === 'string' ? req.query.student_id : undefined, offset(req.query.offset))))
accountabilityAdminRoutes.get('/excuses/:id', action(async (req, _res, actor) => service.readExcuse(actor, String(req.params.id))))
accountabilityAdminRoutes.post('/excuses/:id/decision', action(async (req, _res, actor) => service.decide(actor, String(req.params.id), req.body ?? {})))
accountabilityAdminRoutes.post('/excuses/:id/followups', action(async (req, _res, actor) => service.followup(actor, String(req.params.id), req.body ?? {})))
accountabilityAdminRoutes.get('/catalogs', action(async (_req, _res, actor) => service.catalogs(actor)))
accountabilityAdminRoutes.post('/catalogs', action(async (_req, _res, actor) => service.createDraft(actor)))
accountabilityAdminRoutes.get('/catalogs/:id', action(async (req, _res, actor) => service.readCatalog(actor, String(req.params.id))))
accountabilityAdminRoutes.patch('/catalogs/:id', action(async (req, _res, actor) => service.saveCatalog(actor, String(req.params.id), req.body?.catalog, req.body?.expected_revision)))
accountabilityAdminRoutes.post('/catalogs/:id/publish', action(async (req, _res, actor) => service.publish(actor, String(req.params.id), req.body?.expected_revision, req.body?.effective_from)))
accountabilityAdminRoutes.post('/catalogs/:id/cancel', action(async (req, _res, actor) => service.cancelCatalog(actor, String(req.params.id), req.body?.expected_revision)))
accountabilityAdminRoutes.get('/staff', action(async (_req, _res, actor) => staffList(actor)))
accountabilityAdminRoutes.put('/staff', action(async (req, _res, actor) => staffUpdate(actor, req.body ?? {})))
accountabilityAdminRoutes.get('/assignments', action(async (_req, _res, actor) => assignments(actor)))
accountabilityAdminRoutes.put('/assignments', action(async (req, _res, actor) => assign(actor, req.body ?? {})))
accountabilityAdminRoutes.get('/deletion-requests', action(async (_req, _res, actor) => { await service.permission(actor, 'program_manager'); return store.all("SELECT r.*,coalesce(u.name,u.username) user_name FROM accountability_deletion_requests r JOIN users u ON u.id=r.user_id WHERE r.status='PENDING' ORDER BY r.due_at LIMIT 100") }))
accountabilityAdminRoutes.get('/deletion-ledger', action(async (req, _res, actor) => service.deletionLedger(actor, offset(req.query.after), req.query.through === undefined ? undefined : offset(req.query.through))))
accountabilityAdminRoutes.post('/deletion-requests/:id/execute', action(async (req, _res, actor) => { insist(req.body?.confirmed === true, 'INVALID_VALUE', 'أكد نطاق الحذف.'); return service.executeDeletion(actor, String(req.params.id)) }))

function offset(value: unknown): number { const n = Number(value ?? 0); return revision(n) }
