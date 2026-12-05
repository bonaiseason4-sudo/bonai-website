import type { AccountabilityCatalog, AccountabilityDay, AccountabilityExcuse, AccountabilityItem, RecoveryCandidate } from '../../../shared/accountability'
import { activeItems, addDays, allowsExcuse, allowsRecovery, cairoDate, computeAccountabilityStreak, editableDate, insist, retentionStart, revision, scoreDay, text, validDate, validateCatalog } from '../lib/accountability.ts'
import { AccountabilityStore, type DaySnapshot } from '../models/accountability.model.ts'

interface Actor { id: string; role: string; created_at: string }
export class AccountabilityService {
  store: AccountabilityStore
  clock: () => string
  constructor(store: AccountabilityStore, clock: () => string = () => new Date().toISOString()) { this.store = store; this.clock = clock }
  today() { return cairoDate(this.clock()) }
  async permission(actor: Actor, capability: 'program_manager' | 'catalog_edit' | 'catalog_publish') {
    insist((await this.store.capabilities(actor.id))[capability], 'FORBIDDEN', 'هذه العملية تحتاج صلاحية مناسبة.', 403)
  }
  checkDate(date: unknown, actor: Actor): asserts date is string {
    insist(validDate(date) && date <= this.today() && date >= retentionStart(this.today()) && date >= cairoDate(actor.created_at), 'INVALID_DATE', 'اختر يومًا صحيحًا ضمن مدة الاحتفاظ وعمر الحساب.')
  }
  async start(actor: Actor, firstVisit = false) {
    const today = this.today(), start = [addDays(today, -6), cairoDate(actor.created_at)].sort().at(-1)!
    const pending = await this.store.deletion(actor.id)
    insist(pending?.status !== 'PENDING', 'DELETION_PENDING', 'يوجد طلب حذف قيد التنفيذ. أكمله قبل بدء متابعة جديدة.', 409)
    await this.store.statement('INSERT INTO accountability_settings(user_id,started_on,paused,started_at,lifecycle_id) VALUES(?,?,0,?,?) ON CONFLICT(user_id) DO UPDATE SET lifecycle_id=CASE WHEN paused=1 THEN excluded.lifecycle_id ELSE lifecycle_id END,started_at=CASE WHEN paused=1 THEN excluded.started_at ELSE started_at END,started_on=CASE WHEN paused=1 THEN excluded.started_on ELSE started_on END,paused=0 WHERE ?=0', actor.id, start, this.clock(), crypto.randomUUID(), +firstVisit).run()
    return this.day(actor, today)
  }
  async day(actor: Actor, date: string): Promise<AccountabilityDay> {
    this.checkDate(date, actor)
    const now = this.clock(), today = cairoDate(now), settings = await this.store.settings(actor.id)
    const snapshot = await this.store.snapshot(actor.id, date, today)
    const catalog = snapshot ? await this.store.catalog(snapshot.day.catalog_id) : await this.store.catalogFor(date)
    const entries = snapshot?.entries ?? [], excuses = snapshot?.excuses ?? []
    return { date, today, editable: !!settings && !settings.paused && date >= settings.started_on && editableDate(date, today), server_now: now, revision: snapshot?.day.revision ?? 0, catalog, entries, excuses, score: scoreDay(catalog, entries, excuses), accountability_streak: computeAccountabilityStreak(settings?.paused ? [] : await this.scores(actor.id), today, settings?.started_on ?? today, now), settings, capabilities: await this.store.capabilities(actor.id) }
  }
  async scores(userId: string): Promise<{ date: string; total: number }[]> {
    const today = this.today(), db = this.store
    const result = await db.db.batch<Record<string, unknown>>([
      db.statement('SELECT * FROM accountability_days WHERE user_id=? AND expires_on>? ORDER BY local_date', userId, today),
      db.statement('SELECT e.* FROM accountability_entries e JOIN accountability_days d USING(user_id,local_date) WHERE e.user_id=? AND d.expires_on>?', userId, today),
      db.statement('SELECT e.* FROM accountability_excuses e JOIN accountability_days d USING(user_id,local_date) WHERE e.user_id=? AND d.expires_on>? ORDER BY e.submitted_at DESC,e.rowid DESC', userId, today),
    ])
    const cache = new Map<string, AccountabilityCatalog>(), scores = []
    for (const row of result[0].results) {
      const id = String(row.catalog_id), date = String(row.local_date)
      if (!cache.has(id)) cache.set(id, await db.catalog(id))
      const entries = result[1].results.filter(e => e.local_date === date) as unknown as DaySnapshot['entries']
      const excuses = result[2].results.filter(e => e.local_date === date) as unknown as AccountabilityExcuse[]
      scores.push({ date, total: scoreDay(cache.get(id)!, entries, excuses).total })
    }
    return scores
  }
  async history(actor: Actor, from: string, to: string) {
    this.checkDate(from, actor); this.checkDate(to, actor)
    insist(from <= to && to <= addDays(from, 30), 'INVALID_RANGE', 'اختر نطاقًا لا يزيد على ٣١ يومًا.')
    const scores = await this.scores(actor.id)
    return scores.filter(d => d.date >= from && d.date <= to)
  }
  async writable(actor: Actor, date: string, expected: unknown): Promise<{ snapshot: DaySnapshot; catalog: AccountabilityCatalog; expected: number }> {
    this.checkDate(date, actor)
    const settings = await this.store.settings(actor.id)
    insist(settings && !settings.paused && date >= settings.started_on, 'NOT_STARTED', 'ابدأ المتابعة أولًا.', 409)
    insist(editableDate(date, this.today()), 'DATE_NOT_EDITABLE', 'يمكن تعديل اليوم والستة أيام السابقة فقط.')
    const version = revision(expected), catalog = await this.store.catalogFor(date)
    await this.store.ensureDay(actor.id, date, catalog.id, this.clock())
    const snapshot = (await this.store.snapshot(actor.id, date, this.today()))!
    insist(snapshot.day.revision === version, 'REVISION_CONFLICT', 'تغير اليوم. حمّل أحدث نسخة أولًا.', 409)
    return { snapshot, catalog: await this.store.catalog(snapshot.day.catalog_id), expected: version }
  }
  item(catalog: AccountabilityCatalog, key: unknown): AccountabilityItem {
    const item = activeItems(catalog).find(i => i.key === key)
    insist(item, 'INVALID_ITEM', 'الورد غير موجود في نسخة هذا اليوم.'); return item
  }
  async save(actor: Actor, date: string, body: Record<string, unknown>) {
    insist(Object.keys(body).every(k => ['expected_revision', 'changes'].includes(k)), 'INVALID_BODY', 'حقول غير مسموحة في التسجيل.')
    const w = await this.writable(actor, date, body.expected_revision), changes = body.changes
    insist(Array.isArray(changes) && changes.length > 0 && changes.length <= activeItems(w.catalog).length, 'INVALID_BODY', 'راجع علامات التسجيل.')
    const seen = new Set<string>()
    for (const c of changes) {
      insist(c && typeof c === 'object' && Object.keys(c).every(k => ['item_key', 'checked'].includes(k)) && typeof c.checked === 'boolean', 'INVALID_BODY', 'راجع علامات التسجيل.')
      const item = this.item(w.catalog, c.item_key)
      insist(!seen.has(item.key), 'INVALID_ITEM', 'لا تكرر الورد في الطلب.'); seen.add(item.key)
      insist(!w.snapshot.entries.some(e => e.item_key === item.key && e.mode === 'RECOVERY') && !w.snapshot.excuses.some(e => e.item_key === item.key && ['PENDING', 'APPROVED'].includes(e.status)), 'ALREADY_CREDITED', 'راجع العذر أو الاستدراك قبل تعديل أداء هذا الورد.', 409)
    }
    await this.store.mutate(w.snapshot, w.expected, (guard, args) => changes.map(c => c.checked
      ? this.store.statement(`INSERT INTO accountability_entries SELECT ?,?,?,?,?,?,? WHERE ${guard} ON CONFLICT(user_id,local_date,item_key) DO UPDATE SET mode='ON_DAY',performed_on=excluded.performed_on,recorded_at=excluded.recorded_at`, actor.id, date, w.catalog.id, c.item_key, 'ON_DAY', date, this.clock(), ...args)
      : this.store.statement(`DELETE FROM accountability_entries WHERE user_id=? AND local_date=? AND item_key=? AND mode='ON_DAY' AND ${guard}`, actor.id, date, c.item_key, ...args)))
    return this.day(actor, date)
  }
  async submitExcuse(actor: Actor, body: Record<string, unknown>) {
    const date = String(body.date), w = await this.writable(actor, date, body.expected_revision), item = this.item(w.catalog, body.item_key), reason = text(body.reason, 500, true)
    insist(allowsExcuse(item), 'EXCUSE_NOT_ALLOWED', 'هذا الورد لا يقبل تقديم عذر.')
    insist(!w.snapshot.entries.some(e => e.item_key === item.key) && !w.snapshot.excuses.some(e => e.item_key === item.key && ['PENDING', 'APPROVED'].includes(e.status)), 'ALREADY_CREDITED', 'الورد مسجل أو له طلب قائم.', 409)
    await this.store.mutate(w.snapshot, w.expected, (guard, args) => [this.store.statement(`INSERT INTO accountability_excuses(id,user_id,local_date,catalog_id,item_key,status,reason,submitted_at) SELECT ?,?,?,?,?,'PENDING',?,? WHERE ${guard}`, crypto.randomUUID(), actor.id, date, w.catalog.id, item.key, reason, this.clock(), ...args)])
    return this.day(actor, date)
  }
  async withdraw(actor: Actor, id: string, expected: unknown) {
    const excuse = await this.store.excuse(id, this.today())
    insist(excuse && excuse.user_id === actor.id, 'NOT_FOUND', 'الطلب غير موجود.', 404)
    const w = await this.writable(actor, excuse.local_date, expected)
    insist(excuse.status === 'PENDING', 'ALREADY_REVIEWED', 'لا يمكن سحب هذا الطلب الآن.', 409)
    await this.store.mutate(w.snapshot, w.expected, (guard, args) => [this.store.statement(`UPDATE accountability_excuses SET status='WITHDRAWN',revision=revision+1 WHERE id=? AND status='PENDING' AND ${guard}`, id, ...args)])
    return this.day(actor, excuse.local_date)
  }
  async recovery(actor: Actor): Promise<RecoveryCandidate[]> {
    const candidates: RecoveryCandidate[] = [], today = this.today(), settings = await this.store.settings(actor.id)
    if (!settings || settings.paused) return candidates
    for (let n = 1; n <= 6; n++) {
      const date = addDays(today, -n)
      if (date < settings.started_on || date < cairoDate(actor.created_at)) continue
      const snapshot = await this.store.snapshot(actor.id, date, today), catalog = snapshot ? await this.store.catalog(snapshot.day.catalog_id) : await this.store.catalogFor(date)
      const item = activeItems(catalog).find(allowsRecovery)
      if (!item) continue
      const entry = snapshot?.entries.find(e => e.item_key === item.key), approved = snapshot?.excuses.some(e => e.item_key === item.key && e.status === 'APPROVED')
      if (entry?.mode === 'ON_DAY' || approved) continue
      candidates.push({ original_date: date, item_key: item.key, label: item.label, weight: item.weight, deadline: addDays(date, 6), revision: snapshot?.day.revision ?? 0, recovered: entry?.mode === 'RECOVERY', pending_excuse: !!snapshot?.excuses.some(e => e.item_key === item.key && e.status === 'PENDING') })
    }
    return candidates
  }
  async recover(actor: Actor, body: Record<string, unknown>, undo = false) {
    const date = String(body.original_date), w = await this.writable(actor, date, body.expected_revision)
    const item = activeItems(w.catalog).find(allowsRecovery)
    insist(item && date < this.today() && this.today() <= addDays(date, 6), 'RECOVERY_EXPIRED', 'الاستدراك متاح لورد القرآن خلال الستة أيام التالية فقط.')
    const entry = w.snapshot.entries.find(e => e.item_key === item.key)
    insist(undo ? entry?.mode === 'RECOVERY' : !entry && !w.snapshot.excuses.some(e => e.item_key === item.key && e.status === 'APPROVED'), 'ALREADY_CREDITED', 'راجع حالة الورد قبل الاستدراك.', 409)
    if (!undo) insist(body.confirm_separate === true, 'INVALID_VALUE', 'أكد أداء ورد مستقل عن ورد اليوم الحالي.')
    await this.store.mutate(w.snapshot, w.expected, (guard, args) => undo
      ? [this.store.statement(`DELETE FROM accountability_entries WHERE user_id=? AND local_date=? AND item_key=? AND mode='RECOVERY' AND ${guard}`, actor.id, date, item.key, ...args)]
      : [this.store.statement(`INSERT INTO accountability_entries SELECT ?,?,?,?,?,?,? WHERE ${guard}`, actor.id, date, w.catalog.id, item.key, 'RECOVERY', this.today(), this.clock(), ...args), this.store.statement(`UPDATE accountability_excuses SET status='WITHDRAWN',revision=revision+1,response=? WHERE user_id=? AND local_date=? AND item_key=? AND status='PENDING' AND ${guard}`, 'أُغلق الطلب بعد استدراك الورد.', actor.id, date, item.key, ...args)])
    return this.day(actor, date)
  }
  async readExcuse(actor: Actor, id: string) {
    const excuse = await this.store.excuse(id, this.today())
    insist(excuse, 'NOT_FOUND', 'الطلب غير موجود أو انتهت مدة الاحتفاظ.', 404)
    insist(excuse.user_id === actor.id || await this.store.canFollow(actor.id, excuse.user_id), 'FORBIDDEN', 'لا يمكنك الاطلاع على هذا الطلب.', 403)
    excuse.reviews = await this.store.all('SELECT r.*,coalesce(u.name,u.username) reviewer_name FROM accountability_excuse_reviews r JOIN users u ON u.id=r.reviewer_id WHERE excuse_id=? ORDER BY created_at', id)
    excuse.followups = await this.store.all('SELECT f.*,coalesce(u.name,u.username) author_name FROM accountability_followups f JOIN users u ON u.id=f.author_id WHERE excuse_id=? ORDER BY created_at', id)
    if (excuse.user_id !== actor.id) await this.store.log(actor.id, excuse.user_id, 'READ_EXCUSE', this.clock())
    return excuse
  }
  async listExcuses(actor: Actor, admin: boolean, studentId?: string, offset = 0) {
    if (admin) { const p = await this.store.capabilities(actor.id); insist(p.program_manager || p.mentor, 'FORBIDDEN', 'لا توجد صلاحية لمراجعة الأعذار.', 403) }
    if (studentId) insist(await this.store.canFollow(actor.id, studentId), 'FORBIDDEN', 'المتابعة غير مسندة إليك.', 403)
    const rows = await this.store.excuses(actor.id, this.today(), admin, studentId, offset)
    if (admin) for (const id of new Set(rows.map(r => r.user_id))) await this.store.log(actor.id, id, 'LIST_EXCUSES', this.clock())
    return rows
  }
  async decide(actor: Actor, id: string, body: Record<string, unknown>) {
    const excuse = await this.store.excuse(id, this.today())
    insist(excuse, 'NOT_FOUND', 'الطلب غير موجود أو انتهت مدة الاحتفاظ.', 404)
    insist(await this.store.canFollow(actor.id, excuse.user_id), 'FORBIDDEN', 'لا يمكنك مراجعة هذا الطلب.', 403)
    insist(['APPROVED', 'REJECTED'].includes(String(body.decision)) && excuse.status === 'PENDING' && excuse.revision === revision(body.expected_revision), 'ALREADY_REVIEWED', 'تغير الطلب أو سبق حسمه. حدّث القائمة.', 409)
    const catalog = await this.store.catalog(excuse.catalog_id)
    insist(allowsExcuse(this.item(catalog, excuse.item_key)), 'EXCUSE_NOT_ALLOWED', 'البند لا يقبل أعذارًا.')
    const snapshot = (await this.store.snapshot(excuse.user_id, excuse.local_date, this.today()))!
    insist(snapshot.excuses.some(e => e.id === id && e.status === 'PENDING' && e.revision === excuse.revision), 'ALREADY_REVIEWED', 'تغير الطلب.', 409)
    const response = text(body.response ?? '', 500), now = this.clock()
    await this.store.mutate(snapshot, snapshot.day.revision, (guard, args) => [
      this.store.statement(`UPDATE accountability_excuses SET status=?,response=?,reviewer_id=?,reviewed_at=?,revision=revision+1 WHERE id=? AND status='PENDING' AND revision=? AND ${guard}`, body.decision, response, actor.id, now, id, excuse.revision, ...args),
      this.store.statement(`INSERT INTO accountability_excuse_reviews SELECT ?,?,?,?,?,?,? WHERE ${guard}`, crypto.randomUUID(), id, actor.id, 'PENDING', body.decision, response, now, ...args),
      this.store.statement(`INSERT INTO accountability_access_log SELECT ?,?,?,?,? WHERE ${guard}`, crypto.randomUUID(), actor.id, excuse.user_id, 'REVIEW_EXCUSE', now, ...args),
    ], { sql: "EXISTS(SELECT 1 FROM users a LEFT JOIN accountability_staff_permissions p ON p.user_id=a.id WHERE a.id=? AND a.role='admin' AND (p.program_manager=1 OR EXISTS(SELECT 1 FROM accountability_mentor_assignments WHERE mentor_id=a.id AND student_id=?)))", args: [actor.id, excuse.user_id] })
    return this.readExcuse(actor, id)
  }
  async followup(actor: Actor, id: string, body: Record<string, unknown>) {
    const excuse = await this.store.excuse(id, this.today())
    insist(excuse && await this.store.canFollow(actor.id, excuse.user_id), 'FORBIDDEN', 'لا يمكنك إضافة متابعة لهذا الطلب.', 403)
    const next = body.next_review_on || null
    insist(next === null || validDate(next) && next >= this.today(), 'INVALID_DATE', 'راجع موعد المتابعة.')
    const result = await this.store.statement(`INSERT INTO accountability_followups SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM accountability_excuses e JOIN users a ON a.id=? LEFT JOIN accountability_staff_permissions p ON p.user_id=a.id WHERE e.id=? AND e.local_date>=? AND e.user_id<>a.id AND a.role='admin' AND (p.program_manager=1 OR EXISTS(SELECT 1 FROM accountability_mentor_assignments WHERE mentor_id=a.id AND student_id=e.user_id)))`, crypto.randomUUID(), id, actor.id, text(body.note, 500, true), text(body.agreed_action ?? '', 500), next, this.clock(), actor.id, id, retentionStart(this.today())).run()
    insist(result.meta.changes === 1, 'FORBIDDEN', 'تغيرت صلاحية المتابعة. حدّث القائمة.', 403)
    await this.store.log(actor.id, excuse.user_id, 'FOLLOWUP', this.clock())
    return this.readExcuse(actor, id)
  }
  async requestDeletion(actor: Actor) {
    const prior = await this.store.deletion(actor.id)
    if (prior?.status === 'PENDING') return prior
    const now = this.clock(), due = new Date(Date.parse(now) + 7 * 86400000).toISOString()
    await this.store.statement("INSERT INTO accountability_deletion_requests(id,user_id,requested_at,due_at,status) VALUES(?,?,?,?,'PENDING')", crypto.randomUUID(), actor.id, now, due).run()
    return this.store.deletion(actor.id)
  }
  async executeDeletion(actor: Actor, id: string) {
    await this.permission(actor, 'program_manager')
    const op = crypto.randomUUID(), now = this.clock(), db = this.store
    const guard = 'EXISTS(SELECT 1 FROM accountability_deletion_requests WHERE id=? AND operation_id=? AND status=\'PENDING\')', args = [id, op]
    const results = await db.db.batch([
      db.statement("UPDATE accountability_deletion_requests SET operation_id=? WHERE id=? AND status='PENDING' AND EXISTS(SELECT 1 FROM accountability_staff_permissions p JOIN users u ON u.id=p.user_id WHERE u.id=? AND u.role='admin' AND p.program_manager=1)", op, id, actor.id),
      db.statement(`UPDATE accountability_settings SET paused=1 WHERE user_id=(SELECT user_id FROM accountability_deletion_requests WHERE id=?) AND ${guard}`, id, ...args),
      db.statement(`DELETE FROM accountability_days WHERE user_id=(SELECT user_id FROM accountability_deletion_requests WHERE id=?) AND ${guard}`, id, ...args),
      db.statement(`DELETE FROM accountability_access_log WHERE subject_id=(SELECT user_id FROM accountability_deletion_requests WHERE id=?) AND ${guard}`, id, ...args),
      db.statement(`DELETE FROM accountability_mentor_assignments WHERE student_id=(SELECT user_id FROM accountability_deletion_requests WHERE id=?) AND ${guard}`, id, ...args),
      db.statement(`INSERT INTO accountability_deletion_events(request_id,user_id,lifecycle_id,processed_at) SELECT r.id,r.user_id,coalesce(s.lifecycle_id,'legacy'),? FROM accountability_deletion_requests r LEFT JOIN accountability_settings s ON s.user_id=r.user_id WHERE ${guard} AND r.id=?`, now, ...args, id),
      db.statement(`UPDATE accountability_deletion_requests SET status='COMPLETED',processed_at=?,processor_id=? WHERE ${guard}`, now, actor.id, ...args),
    ])
    insist(results[0].meta.changes === 1, 'NOT_FOUND', 'الطلب غير موجود أو نُفّذ بالفعل.', 409)
    return db.first('SELECT * FROM accountability_deletion_requests WHERE id=?', id)
  }
  async deletionLedger(actor: Actor, after: number, through?: number) {
    await this.permission(actor, 'program_manager')
    const upper = through ?? (await this.store.first<{ n: number }>('SELECT coalesce(max(sequence),0) n FROM accountability_deletion_events'))!.n
    return { through: upper, events: await this.store.all('SELECT sequence,request_id,user_id,lifecycle_id,processed_at FROM accountability_deletion_events WHERE sequence>? AND sequence<=? ORDER BY sequence LIMIT 500', after, upper) }
  }
  async catalogs(actor: Actor) { await this.permission(actor, 'catalog_edit'); return this.store.all<{ id: string; status: string; effective_from: string | null; revision: number }>('SELECT id,status,effective_from,revision FROM accountability_catalogs ORDER BY created_at DESC,id') }
  async readCatalog(actor: Actor, id: string) { await this.permission(actor, 'catalog_edit'); return this.store.catalog(id) }
  async createDraft(actor: Actor) {
    await this.permission(actor, 'catalog_edit')
    const base = await this.store.first<{ id: string }>("SELECT id FROM accountability_catalogs WHERE status='PUBLISHED' ORDER BY effective_from DESC LIMIT 1")
    const c = await this.store.catalog(base!.id), id = crypto.randomUUID(), now = this.clock()
    c.id = id; c.status = 'DRAFT'; c.effective_from = null; c.revision = 0
    await this.store.db.batch([
      this.store.statement("INSERT INTO accountability_catalogs(id,status,created_by,created_at,base_catalog_id) VALUES(?,'DRAFT',?,?,?)", id, actor.id, now, base!.id),
      ...this.store.catalogStatements(c, actor.id, now, "EXISTS(SELECT 1 FROM accountability_catalogs WHERE id=? AND status='DRAFT')", [id]),
      this.store.statement('INSERT INTO accountability_catalog_audit VALUES(?,?,?,?,?)', crypto.randomUUID(), id, actor.id, 'CREATE_DRAFT', now),
    ])
    return this.store.catalog(id)
  }
  async saveCatalog(actor: Actor, id: string, input: unknown, expected: unknown) {
    await this.permission(actor, 'catalog_edit')
    const current = await this.store.catalog(id)
    insist(current.status === 'DRAFT', 'CATALOG_LOCKED', 'انسخ النسخة المنشورة إلى مسودة لتعديلها.', 409)
    const base = await this.store.first<{ base_catalog_id: string }>('SELECT base_catalog_id FROM accountability_catalogs WHERE id=?', id)
    const c = structuredClone(validateCatalog(input, false, await this.store.catalog(base!.base_catalog_id)))
    c.id = id; c.revision = revision(expected); c.status = 'DRAFT'; c.effective_from = null
    // A content edit invalidates previous religious review; checking it again is a separate save.
    for (const i of c.items) for (const content of i.content) {
      const prior = current.items.find(old => old.key === i.key)?.content.find(old => old.id === content.id)
      if (prior && (prior.body !== content.body || prior.source !== content.source || prior.kind !== content.kind)) content.reviewed = false
    }
    const op = crypto.randomUUID(), now = this.clock(), guard = "EXISTS(SELECT 1 FROM accountability_catalogs WHERE id=? AND status='DRAFT' AND last_operation_id=?)", args = [id, op]
    const results = await this.store.db.batch([
      this.store.statement("UPDATE accountability_catalogs SET revision=revision+1,last_operation_id=? WHERE id=? AND status='DRAFT' AND revision=?", op, id, c.revision),
      ...this.store.catalogStatements(c, actor.id, now, guard, args),
      this.store.statement(`INSERT INTO accountability_catalog_audit SELECT ?,?,?,?,? WHERE ${guard}`, crypto.randomUUID(), id, actor.id, 'SAVE_DRAFT', now, ...args),
    ])
    insist(results[0].meta.changes === 1, 'REVISION_CONFLICT', 'تغيرت المسودة. حمّل أحدث نسخة.', 409)
    return this.store.catalog(id)
  }
  async publish(actor: Actor, id: string, expected: unknown, effective: unknown) {
    await this.permission(actor, 'catalog_publish')
    const c = await this.store.catalog(id)
    insist(c.status === 'DRAFT' && c.revision === revision(expected), 'REVISION_CONFLICT', 'المسودة غير قابلة للنشر أو تغيرت.', 409)
    validateCatalog(c, true)
    insist(validDate(effective) && effective > this.today(), 'INVALID_DATE', 'يبدأ النشر من يوم مستقبلي بالقاهرة.')
    const now = this.clock(), op = crypto.randomUUID()
    const result = await this.store.db.batch([
      this.store.statement("UPDATE accountability_catalogs SET status='PUBLISHED',effective_from=?,published_by=?,revision=revision+1,last_operation_id=? WHERE id=? AND revision=? AND status='DRAFT' AND base_catalog_id=(SELECT id FROM accountability_catalogs WHERE status='PUBLISHED' ORDER BY effective_from DESC LIMIT 1) AND ?>(SELECT max(effective_from) FROM accountability_catalogs WHERE status='PUBLISHED')", effective, actor.id, op, id, c.revision, effective),
      this.store.statement('INSERT INTO accountability_catalog_audit SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM accountability_catalogs WHERE id=? AND last_operation_id=?)', crypto.randomUUID(), id, actor.id, 'PUBLISH', now, id, op),
    ])
    insist(result[0].meta.changes === 1, 'REVISION_CONFLICT', 'نُشرت نسخة أحدث. أنشئ مسودة من أحدث نسخة أو اختر موعدًا بعدها.', 409)
    return this.store.catalog(id)
  }
  async cancelCatalog(actor: Actor, id: string, expected: unknown) {
    await this.permission(actor, 'catalog_publish')
    const result = await this.store.statement("UPDATE accountability_catalogs SET status='CANCELLED',revision=revision+1 WHERE id=? AND revision=? AND status='PUBLISHED' AND effective_from>? AND id=(SELECT id FROM accountability_catalogs WHERE status='PUBLISHED' ORDER BY effective_from DESC LIMIT 1)", id, revision(expected), this.today()).run()
    insist(result.meta.changes === 1, 'CATALOG_LOCKED', 'يمكن إلغاء أحدث نسخة مجدولة قبل سريانها فقط.', 409)
    await this.store.statement('INSERT INTO accountability_catalog_audit VALUES(?,?,?,?,?)', crypto.randomUUID(), id, actor.id, 'CANCEL', this.clock()).run()
    return this.store.catalog(id)
  }
}
