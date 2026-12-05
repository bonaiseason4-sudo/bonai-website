import type { AccountabilityCapabilities, AccountabilityCatalog, AccountabilityContent, AccountabilityEntry, AccountabilityExcuse, AccountabilityGroup, AccountabilityItem, AccountabilitySettings, DeletionRequest } from '../../../shared/accountability'
import { addMonths, insist } from '../lib/accountability.ts'

export interface DayRow { user_id: string; local_date: string; catalog_id: string; revision: number; expires_on: string }
export interface DaySnapshot { day: DayRow; entries: AccountabilityEntry[]; excuses: AccountabilityExcuse[] }
type RawItem = Omit<AccountabilityItem, 'key' | 'content' | 'archived' | 'excuse_allowed'> & { item_key: string; archived: number; excuse_allowed: number }
type RawGroup = Omit<AccountabilityGroup, 'archived'> & { archived: number }

// Import-free database injection keeps the same D1 statements testable against local SQLite.
export class AccountabilityStore {
  db: D1Database
  constructor(db: D1Database) { this.db = db }
  statement(sql: string, ...values: unknown[]) { return this.db.prepare(sql).bind(...values) }
  async all<T>(sql: string, ...values: unknown[]): Promise<T[]> { return (await this.statement(sql, ...values).all<T>()).results }
  async first<T>(sql: string, ...values: unknown[]): Promise<T | null> { return this.statement(sql, ...values).first<T>() }
  async catalog(id: string): Promise<AccountabilityCatalog> {
    const rows = await this.db.batch([
      this.statement('SELECT * FROM accountability_catalogs WHERE id=?', id),
      this.statement('SELECT * FROM accountability_groups WHERE catalog_id=? ORDER BY sort_order', id),
      this.statement('SELECT * FROM accountability_items WHERE catalog_id=? ORDER BY sort_order', id),
      this.statement('SELECT * FROM accountability_item_content WHERE catalog_id=? ORDER BY sort_order', id),
    ])
    const base = rows[0].results[0] as unknown as AccountabilityCatalog & { base_catalog_id: string | null }
    insist(base, 'NOT_FOUND', 'نسخة الجدول غير موجودة.', 404)
    const groups = (rows[1].results as unknown as RawGroup[]).map(g => ({ id: g.id, label: g.label, layout: g.layout, archived: !!g.archived }))
    const content = rows[3].results as unknown as (AccountabilityContent & { item_key: string })[]
    const items = (rows[2].results as unknown as RawItem[]).map(i => ({ key: i.item_key, group_id: i.group_id, kind: i.kind, label: i.label, action_label: i.action_label, guidance: i.guidance, weight: i.weight, excuse_allowed: !!i.excuse_allowed, recovery_days: i.recovery_days, archived: !!i.archived, content: content.filter(c => c.item_key === i.item_key).map(c => ({ id: c.id, kind: c.kind, body: c.body, source: c.source, reviewed: !!c.reviewed })) }))
    const publishedKeys = base.status === 'DRAFT' && base.base_catalog_id ? (await this.all<{ item_key: string }>('SELECT item_key FROM accountability_items WHERE catalog_id=?', base.base_catalog_id)).map(i => i.item_key) : items.map(i => i.key)
    return { id: base.id, status: base.status, effective_from: base.effective_from, revision: base.revision, groups, items, published_keys: publishedKeys }
  }
  async catalogFor(date: string): Promise<AccountabilityCatalog> {
    const row = await this.first<{ id: string }>("SELECT id FROM accountability_catalogs WHERE status='PUBLISHED' AND effective_from<=? ORDER BY effective_from DESC LIMIT 1", date)
    insist(row, 'NOT_READY', 'لم يُنشر جدول المتابعة بعد.', 503)
    return this.catalog(row.id)
  }
  async settings(userId: string): Promise<AccountabilitySettings | null> {
    const row = await this.first<{ started_on: string; paused: number }>('SELECT * FROM accountability_settings WHERE user_id=?', userId)
    return row ? { started_on: row.started_on, paused: !!row.paused } : null
  }
  async capabilities(userId: string): Promise<AccountabilityCapabilities> {
    const p = await this.first<{ program_manager: number; catalog_edit: number; catalog_publish: number }>('SELECT p.* FROM accountability_staff_permissions p JOIN users u ON u.id=p.user_id WHERE p.user_id=? AND u.role=\'admin\'', userId)
    const mentor = await this.first("SELECT 1 FROM accountability_mentor_assignments a JOIN users u ON u.id=a.mentor_id WHERE a.mentor_id=? AND u.role='admin' LIMIT 1", userId)
    return { program_manager: !!p?.program_manager, catalog_edit: !!p?.program_manager || !!p?.catalog_edit, catalog_publish: !!p?.program_manager || !!p?.catalog_publish, mentor: !!mentor }
  }
  async canFollow(actorId: string, studentId: string): Promise<boolean> {
    if (actorId === studentId) return false
    const p = await this.capabilities(actorId)
    return p.program_manager || !!await this.first('SELECT 1 FROM accountability_mentor_assignments WHERE mentor_id=? AND student_id=?', actorId, studentId) && p.mentor
  }
  async snapshot(userId: string, date: string, today: string): Promise<DaySnapshot | null> {
    const rows = await this.db.batch([
      this.statement('SELECT * FROM accountability_days WHERE user_id=? AND local_date=? AND expires_on>?', userId, date, today),
      this.statement('SELECT e.* FROM accountability_entries e JOIN accountability_days d USING(user_id,local_date) WHERE e.user_id=? AND e.local_date=? AND d.expires_on>?', userId, date, today),
      this.statement('SELECT e.* FROM accountability_excuses e JOIN accountability_days d USING(user_id,local_date) WHERE e.user_id=? AND e.local_date=? AND d.expires_on>? ORDER BY e.submitted_at DESC, e.rowid DESC', userId, date, today),
    ])
    const day = rows[0].results[0] as unknown as DayRow | undefined
    return day ? { day, entries: rows[1].results as unknown as AccountabilityEntry[], excuses: rows[2].results as unknown as AccountabilityExcuse[] } : null
  }
  async ensureDay(userId: string, date: string, catalogId: string, now = new Date().toISOString()) {
    await this.statement('INSERT OR IGNORE INTO accountability_days(user_id,local_date,catalog_id,expires_on,created_at,lifecycle_id) SELECT ?,?,?,?,?,lifecycle_id FROM accountability_settings WHERE user_id=?', userId, date, catalogId, addMonths(date, 12), now, userId).run()
  }
  // All writes in the batch are conditional on a successful day CAS. A stale revision writes nothing.
  async mutate(snapshot: DaySnapshot, expected: number, build: (guard: string, args: unknown[]) => D1PreparedStatement[], authorization?: { sql: string; args: unknown[] }): Promise<void> {
    const { user_id, local_date } = snapshot.day, op = crypto.randomUUID()
    const guard = 'EXISTS(SELECT 1 FROM accountability_days WHERE user_id=? AND local_date=? AND last_operation_id=?)'
    const args = [user_id, local_date, op]
    const result = await this.db.batch([
      this.statement(`UPDATE accountability_days SET revision=revision+1,last_operation_id=? WHERE user_id=? AND local_date=? AND revision=?${authorization ? ` AND (${authorization.sql})` : ''}`, op, user_id, local_date, expected, ...(authorization?.args ?? [])),
      ...build(guard, args),
    ])
    insist(result[0].meta.changes === 1, 'REVISION_CONFLICT', 'تغير اليوم. حمّل أحدث نسخة قبل إعادة المحاولة.', 409)
  }
  async excuse(id: string, today: string): Promise<(AccountabilityExcuse & { catalog_id: string }) | null> {
    return this.first('SELECT e.* FROM accountability_excuses e JOIN accountability_days d USING(user_id,local_date) WHERE e.id=? AND d.expires_on>?', id, today)
  }
  async excuses(actorId: string, today: string, admin: boolean, studentId?: string, offset = 0): Promise<AccountabilityExcuse[]> {
    const p = admin ? await this.capabilities(actorId) : null
    const scope = admin ? p?.program_manager ? 'e.user_id!=?' : 'e.user_id IN(SELECT student_id FROM accountability_mentor_assignments WHERE mentor_id=?)' : 'e.user_id=?'
    return this.all(`SELECT e.*,u.name user_name,i.label item_label,d.revision day_revision FROM accountability_excuses e JOIN accountability_days d USING(user_id,local_date) JOIN users u ON u.id=e.user_id JOIN accountability_items i ON i.catalog_id=e.catalog_id AND i.item_key=e.item_key WHERE ${scope} AND d.expires_on>? ${studentId ? 'AND e.user_id=?' : ''} ORDER BY e.submitted_at DESC,e.id LIMIT 50 OFFSET ?`, actorId, today, ...(studentId ? [studentId] : []), offset)
  }
  async deletion(userId: string): Promise<DeletionRequest | null> { return this.first('SELECT * FROM accountability_deletion_requests WHERE user_id=? ORDER BY requested_at DESC LIMIT 1', userId) }
  async log(actor: string, subject: string, action: string, now: string) { await this.statement('INSERT INTO accountability_access_log VALUES(?,?,?,?,?)', crypto.randomUUID(), actor, subject, action, now).run() }
  async purge(today: string): Promise<void> {
    await this.db.batch([
      this.statement('DELETE FROM accountability_days WHERE expires_on<=?', today),
      this.statement('DELETE FROM accountability_access_log WHERE substr(created_at,1,10)<?', addMonths(today, -12)),
      this.statement('DELETE FROM accountability_deletion_events WHERE substr(processed_at,1,10)<?', addMonths(today, -12)),
    ])
  }
  catalogStatements(c: AccountabilityCatalog, actor: string, now: string, guard: string, args: unknown[]): D1PreparedStatement[] {
    const statements: D1PreparedStatement[] = []
    statements.push(this.statement(`DELETE FROM accountability_item_content WHERE catalog_id=? AND ${guard}`, c.id, ...args))
    statements.push(this.statement(`DELETE FROM accountability_items WHERE catalog_id=? AND ${guard}`, c.id, ...args))
    statements.push(this.statement(`DELETE FROM accountability_groups WHERE catalog_id=? AND ${guard}`, c.id, ...args))
    // JSON bulk inserts keep catalog saves within D1's per-invocation query limits.
    // The service validates every field before constructing these bound payloads.
    const groups = c.groups.map((g, index) => [c.id, g.id, g.label, g.layout, index, +g.archived])
    const items = c.items.map((i, index) => [c.id, i.key, i.group_id, i.kind, i.label, i.action_label, i.guidance, i.weight, index, +i.excuse_allowed, i.recovery_days, +i.archived])
    const content = c.items.flatMap(i => i.content.map((entry, order) => [c.id, i.key, entry.id, entry.kind, entry.body, entry.source, +entry.reviewed, order, entry.reviewed ? actor : null, entry.reviewed ? now : null]))
    for (const [table, rows, columns] of [['accountability_groups', groups, 6], ['accountability_items', items, 12], ['accountability_item_content', content, 10]] as const) {
      const fields = Array.from({ length: columns }, (_, index) => `json_extract(value,'$[${index}]')`).join(',')
      statements.push(this.statement(`INSERT INTO ${table} SELECT ${fields} FROM json_each(?) WHERE ${guard}`, JSON.stringify(rows), ...args))
    }
    return statements
  }
}
