import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { buildRestoreSql, validateLedger } from './accountability-deletion-ledger.mjs'
import { SQLiteD1 } from './sqlite-d1.mjs'
import { AccountabilityStore } from '../src/models/accountability.model.ts'
import { AccountabilityService } from '../src/services/accountability.service.ts'
import { addDays, addMonths, cairoDate, computeAccountabilityStreak, editableDate, retentionStart, scoreDay, validateCatalog } from '../src/lib/accountability.ts'

const NOW = '2026-12-05T10:00:00Z', TODAY = '2026-12-05'
async function setup() {
  const db = new SQLiteD1(), dir = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) db.sqlite.exec(readFileSync(new URL(file, dir), 'utf8'))
  const actors = {}
  for (const [id, role] of [['student','user'],['other','user'],['manager','admin'],['mentor','admin'],['content','admin']]) {
    actors[id] = { id, role, created_at: '2025-10-01T00:00:00Z' }
    db.sqlite.prepare('INSERT INTO users(id,username,name,password_hash,role,created_at) VALUES(?,?,?,?,?,?)').run(id, id, 'اسم تجريبي', 'test-only', role, actors[id].created_at)
  }
  db.sqlite.exec("INSERT INTO accountability_staff_permissions VALUES('manager',1,1,1),('content',0,1,1); INSERT INTO accountability_mentor_assignments VALUES('student','mentor','manager','2026-12-05T00:00:00Z'); INSERT INTO playlists(id,title) VALUES('lessons','دروس'); INSERT INTO videos(id,playlist_id,title) VALUES('lesson','lessons','درس'); INSERT INTO attendances VALUES('student','lesson','LIVE','2026-12-01T00:00:00Z')")
  let now = NOW
  const store = new AccountabilityStore(db), service = new AccountabilityService(store, () => now)
  await service.start(actors.student)
  return { db, store, service, ...actors, setNow: value => { now = value } }
}
function rejected(action, code) { return assert.rejects(action, e => e.code === code, `expected ${code}`) }
async function mark(f, date, except = []) {
  const day = await f.service.day(f.student, date)
  return f.service.save(f.student, date, { expected_revision: day.revision, changes: day.catalog.items.filter(i => !except.includes(i.key)).map(i => ({ item_key: i.key, checked: true })) })
}

test('Cairo calendar dates cover midnight and DST, not device time or elapsed 24h', () => {
  assert.equal(cairoDate('2026-12-04T22:00:00Z'), '2026-12-05')
  assert.equal(cairoDate('2026-07-04T21:00:00Z'), '2026-07-05')
  assert.equal(addDays('2026-04-24', -6), '2026-04-18')
  assert.equal(editableDate('2026-11-29', TODAY), true)
  assert.equal(editableDate('2026-11-28', TODAY), false)
  assert.equal(editableDate('2026-12-06', TODAY), false)
  assert.equal(addMonths('2024-02-29', 12), '2025-02-28')
  assert.equal(retentionStart('2025-02-28'), '2024-03-01')
})
test('all migrations apply; initial definitions are nine items totaling100 and isolated from attendance', async () => {
  const f = await setup(), before = f.db.sqlite.prepare('SELECT * FROM attendances').all()
  const day = await mark(f, TODAY)
  assert.equal(day.catalog.items.length, 9); assert.equal(day.score.total, 100)
  assert.equal(day.accountability_streak.current_run, 1)
  assert.deepEqual(f.db.sqlite.prepare('SELECT * FROM attendances').all(), before)
  assert.equal((await f.service.day(f.other, TODAY)).score.total, 0)
})
test('explicit save, reverse mark, stale revision and forbidden client score fields', async () => {
  const f = await setup(), a = await mark(f, TODAY)
  await rejected(f.service.save(f.student, TODAY, { expected_revision: 0, changes: [{ item_key: 'prayer_fajr', checked: false }] }), 'REVISION_CONFLICT')
  await rejected(f.service.save(f.student, TODAY, { expected_revision: a.revision, score: 100, changes: [] }), 'INVALID_BODY')
  const b = await f.service.save(f.student, TODAY, { expected_revision: a.revision, changes: [{ item_key: 'prayer_fajr', checked: false }] })
  assert.equal(b.score.total, 90); assert.equal(b.accountability_streak.current_run, 0)
  assert.equal((await f.service.day(f.student, TODAY)).revision, b.revision)
})
test('required prayer excuses are rejected at service and database levels', async () => {
  const f = await setup()
  await rejected(f.service.submitExcuse(f.student, { date: TODAY, item_key: 'prayer_fajr', reason: 'رسالة تجريبية', expected_revision: 0 }), 'EXCUSE_NOT_ALLOWED')
  assert.throws(() => f.db.sqlite.exec("INSERT INTO accountability_excuses(id,user_id,local_date,catalog_id,item_key,status,reason,submitted_at) VALUES('bad','student','2026-12-05','initial','prayer_fajr','APPROVED','reason','now')"), /CHECK/)
})
test('pending and rejected excuses score0; approval scores the full original weight once', async () => {
  const f = await setup()
  const marked = await mark(f, TODAY, ['quran_wird'])
  const pending = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'quran_wird', reason: 'رسالة تجريبية', expected_revision: marked.revision })
  assert.equal(pending.score.total, 80); assert.equal(pending.score.pending, 20)
  const request = pending.excuses[0]
  await f.service.decide(f.mentor, request.id, { decision: 'APPROVED', response: 'رد تجريبي', expected_revision: request.revision })
  const final = await f.service.day(f.student, TODAY)
  assert.equal(final.score.total, 100); assert.equal(final.score.excused, 20); assert.equal(final.accountability_streak.current_run, 1)
  await rejected(f.service.decide(f.manager, request.id, { decision: 'APPROVED', expected_revision: request.revision }), 'ALREADY_REVIEWED')
  assert.equal(f.db.sqlite.prepare('SELECT count(*) n FROM accountability_excuse_reviews').get().n, 1)
})
test('review is scoped to assigned mentor/manager; content permission does not expose excuses', async () => {
  const f = await setup(), pending = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'good_deed', reason: 'رسالة تجريبية', expected_revision: 0 }), id = pending.excuses[0].id
  await rejected(f.service.readExcuse(f.other, id), 'FORBIDDEN')
  await rejected(f.service.readExcuse(f.content, id), 'FORBIDDEN')
  await rejected(f.service.decide(f.student, id, { decision: 'APPROVED', expected_revision: 0 }), 'FORBIDDEN')
  assert.equal((await f.service.listExcuses(f.mentor, true)).length, 1)
  assert.equal((await f.store.capabilities(f.content.id)).catalog_edit, true)
  await f.store.statement('DELETE FROM accountability_mentor_assignments WHERE student_id=?', f.student.id).run()
  await rejected(f.service.readExcuse(f.mentor, id), 'FORBIDDEN')
  assert.equal((await f.service.readExcuse(f.manager, id)).reason, 'رسالة تجريبية')
})
test('self review remains forbidden even to program manager', async () => {
  const f = await setup(); await f.service.start(f.manager)
  const day = await f.service.submitExcuse(f.manager, { date: TODAY, item_key: 'quran_wird', reason: 'رسالة تجريبية', expected_revision: 0 })
  await rejected(f.service.decide(f.manager, day.excuses[0].id, { decision: 'APPROVED', expected_revision: 0 }), 'FORBIDDEN')
})
test('review can arrive after the edit window; days retain their original catalog', async () => {
  const f = await setup(), day = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'quran_wird', reason: 'رسالة تجريبية', expected_revision: 0 })
  f.setNow('2026-12-20T12:00:00Z')
  await f.service.decide(f.manager, day.excuses[0].id, { decision: 'APPROVED', expected_revision: 0 })
  const later = await f.service.day(f.student, TODAY)
  assert.equal(later.score.total, 20); assert.equal(later.editable, false)
  await rejected(f.service.save(f.student, TODAY, { expected_revision: later.revision, changes: [{ item_key: 'good_deed', checked: true }] }), 'DATE_NOT_EDITABLE')
})
test('Quran recovery on sixth following day repairs its original day without crediting today', async () => {
  const f = await setup(), original = '2026-11-29', day = await mark(f, original, ['quran_wird'])
  const pending = await f.service.submitExcuse(f.student, { date: original, item_key: 'quran_wird', reason: 'رسالة تجريبية', expected_revision: day.revision })
  const done = await f.service.recover(f.student, { original_date: original, expected_revision: pending.revision, confirm_separate: true })
  assert.equal(done.score.total, 100); assert.equal(done.score.recovery, 20); assert.equal(done.excuses[0].status, 'WITHDRAWN')
  assert.equal((await f.service.day(f.student, TODAY)).score.total, 0)
  const undone = await f.service.recover(f.student, { original_date: original, expected_revision: done.revision }, true)
  assert.equal(undone.score.total, 80); assert.equal(undone.excuses[0].status, 'WITHDRAWN')
  await rejected(f.service.recover(f.student, { original_date: '2026-11-28', expected_revision: 0, confirm_separate: true }), 'NOT_STARTED')
  await rejected(f.service.recover(f.student, { original_date: TODAY, expected_revision: 0, confirm_separate: true }), 'RECOVERY_EXPIRED')
})
test('duplicate mark requests and simultaneous review/recovery cannot grant double credit', async () => {
  const f = await setup(), day = await f.service.submitExcuse(f.student, { date: '2026-12-04', item_key: 'quran_wird', reason: 'رسالة تجريبية', expected_revision: 0 })
  const results = await Promise.allSettled([
    f.service.decide(f.mentor, day.excuses[0].id, { decision: 'APPROVED', expected_revision: 0 }),
    f.service.recover(f.student, { original_date: '2026-12-04', expected_revision: day.revision, confirm_separate: true }),
  ])
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1)
  assert.equal((await f.service.day(f.student, '2026-12-04')).score.total, 20)
})
test('D1 conditional-write batch rolls back a failed statement including its revision change', async () => {
  const f = await setup(); await f.store.ensureDay('student', TODAY, 'initial')
  const snapshot = await f.store.snapshot('student', TODAY, TODAY)
  await assert.rejects(f.store.mutate(snapshot, 0, () => [f.store.statement('INSERT INTO nonexistent_table VALUES(1)')]))
  assert.equal((await f.store.snapshot('student', TODAY, TODAY)).day.revision, 0)
})
test('saved-only streak keeps yesterday during today, counts gaps and repairs in original days', () => {
  const rows = [{ date: '2026-12-01', total: 100 }, { date: '2026-12-02', total: 90 }, { date: '2026-12-03', total: 100 }, { date: '2026-12-04', total: 100 }]
  let streak = computeAccountabilityStreak(rows, TODAY, '2026-12-01', NOW)
  assert.equal(streak.current_run, 2); assert.equal(streak.best_run, 2)
  rows.push({ date: TODAY, total: 100 }); streak = computeAccountabilityStreak(rows, TODAY, '2026-12-01', NOW)
  assert.equal(streak.current_run, 3)
  rows[1].total = 100; assert.equal(computeAccountabilityStreak(rows, TODAY, '2026-12-01', NOW).current_run, 5)
  rows[4].total = 0; assert.equal(computeAccountabilityStreak(rows, '2026-12-06', '2026-12-01', NOW).current_run, 0)
})
async function reviewedDraft(f) {
  let c = await f.service.createDraft(f.content)
  for (const i of c.items.filter(i => i.kind === 'dhikr')) i.content = [{ id: 'dhikr', kind: 'DHIKR', body: 'نص تجريبي لا للنشر الحقيقي', source: 'مصدر تجريبي', reviewed: true }]
  return f.service.saveCatalog(f.content, c.id, c, c.revision)
}
test('catalog admin can add a tenth item/group; dates use immutable versions, not first-read time', async () => {
  const f = await setup(), original = await mark(f, '2026-12-04')
  let c = await reviewedDraft(f)
  c.groups.push({ id: 'new_group', label: 'مجموعة جديدة', layout: 'list', archived: false })
  c.items.find(i => i.key === 'quran_wird').weight = 10
  c.items.push({ key: 'new_item', group_id: 'new_group', kind: 'general', label: 'عمل جديد', action_label: 'تم', guidance: '', weight: 10, excuse_allowed: true, recovery_days: 0, archived: false, content: [] })
  c = await f.service.saveCatalog(f.content, c.id, c, c.revision)
  await f.service.publish(f.content, c.id, c.revision, '2026-12-06')
  f.setNow('2026-12-06T10:00:00Z')
  assert.equal((await f.service.day(f.student, '2026-12-03')).catalog.id, 'initial')
  assert.equal((await f.service.day(f.student, '2026-12-04')).score.total, original.score.total)
  const newDay = await f.service.day(f.student, '2026-12-06')
  assert.equal(newDay.catalog.items.length, 10)
  const complete = await mark(f, '2026-12-06'); assert.equal(complete.score.total, 100)
  await rejected(f.service.saveCatalog(f.content, c.id, c, c.revision), 'CATALOG_LOCKED')
})
test('catalog publication requires total100, religious source/review and future Cairo date', async () => {
  const f = await setup(), raw = await f.service.createDraft(f.content)
  await rejected(f.service.publish(f.content, raw.id, raw.revision, '2026-12-06'), 'CONTENT_REQUIRED')
  const c = await reviewedDraft(f)
  const broken = structuredClone(c); broken.items[0].weight = 20
  const saved = await f.service.saveCatalog(f.content, broken.id, broken, broken.revision)
  await rejected(f.service.publish(f.content, saved.id, saved.revision, '2026-12-06'), 'INVALID_TOTAL')
  await rejected(f.service.publish(f.content, c.id, c.revision, TODAY), 'REVISION_CONFLICT')
  const valid = await reviewedDraft(f)
  await rejected(f.service.publish(f.content, valid.id, valid.revision, TODAY), 'INVALID_DATE')
  await rejected(f.service.readCatalog(f.student, valid.id), 'FORBIDDEN')
})
test('content edits invalidate prior review and archived definitions preserve historic references', async () => {
  const f = await setup(); let c = await reviewedDraft(f)
  c.items.find(i => i.key === 'morning_adhkar').content[0].body = 'نص معدل تجريبي'
  c = await f.service.saveCatalog(f.content, c.id, c, c.revision)
  assert.equal(c.items.find(i => i.key === 'morning_adhkar').content[0].reviewed, false)
  await rejected(f.service.publish(f.content, c.id, c.revision, '2026-12-06'), 'CONTENT_NOT_REVIEWED')
  const deleted = structuredClone(c); deleted.items.shift()
  await rejected(f.service.saveCatalog(f.content, deleted.id, deleted, deleted.revision), 'ITEM_IN_USE')
  const moved = structuredClone(c); moved.groups.push({ id: 'another', label: 'مجموعة', layout: 'list', archived: false }); moved.items[0].group_id = 'another'
  moved.items[0].excuse_allowed = true
  await rejected(f.service.saveCatalog(f.content, moved.id, moved, moved.revision), 'EXCUSE_NOT_ALLOWED')
})
test('concurrent catalog saves are guarded; cancelling future publication restores preceding version', async () => {
  const f = await setup(), c = await reviewedDraft(f), changed = structuredClone(c)
  changed.groups[0].label = 'اسم معدل'
  const result = await Promise.allSettled([f.service.saveCatalog(f.content, c.id, changed, c.revision), f.service.saveCatalog(f.content, c.id, c, c.revision)])
  assert.equal(result.filter(r => r.status === 'fulfilled').length, 1)
  const latest = await f.store.catalog(c.id), published = await f.service.publish(f.content, c.id, latest.revision, '2026-12-06')
  await f.service.cancelCatalog(f.content, c.id, published.revision)
  assert.equal((await f.store.catalogFor('2026-12-06')).id, 'initial')
})
test('expired data is inaccessible before physical cleanup; cascade removes messages/reviews/notes', async () => {
  const f = await setup(), date = '2025-12-05'
  await f.store.ensureDay('student', date, 'initial')
  f.db.sqlite.exec("INSERT INTO accountability_excuses(id,user_id,local_date,catalog_id,item_key,status,reason,submitted_at) VALUES('expired','student','2025-12-05','initial','quran_wird','PENDING','رسالة','2025-12-05T10:00:00Z'); INSERT INTO accountability_followups VALUES('note','expired','mentor','ملاحظة','عمل',NULL,'2025-12-05T10:00:00Z')")
  await rejected(f.service.readExcuse(f.manager, 'expired'), 'NOT_FOUND')
  assert.equal((await f.store.excuses('manager', TODAY, true)).length, 0)
  await f.store.purge(TODAY)
  assert.equal(f.db.sqlite.prepare('SELECT count(*) n FROM accountability_followups').get().n, 0)
})
test('deletion request due in7days, manager-only execution, full cascade and explicit restart', async () => {
  const f = await setup(), before = f.db.sqlite.prepare('SELECT * FROM attendances').all()
  await mark(f, TODAY)
  const day = await f.service.day(f.student, TODAY)
  await f.service.save(f.student, TODAY, { expected_revision: day.revision, changes: [{ item_key: 'quran_wird', checked: false }] })
  const updated = await f.service.day(f.student, TODAY)
  const pending = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'quran_wird', reason: 'رسالة', expected_revision: updated.revision })
  await f.service.decide(f.mentor, pending.excuses[0].id, { decision: 'APPROVED', expected_revision: 0 })
  const request = await f.service.requestDeletion(f.student)
  assert.equal(Date.parse(request.due_at) - Date.parse(NOW), 7 * 86400000)
  assert.equal((await f.service.requestDeletion(f.student)).id, request.id)
  await rejected(f.service.executeDeletion(f.content, request.id), 'FORBIDDEN')
  await f.service.executeDeletion(f.manager, request.id)
  assert.equal(f.db.sqlite.prepare('SELECT count(*) n FROM accountability_days').get().n, 0)
  assert.equal(f.db.sqlite.prepare('SELECT count(*) n FROM accountability_excuses').get().n, 0)
  assert.equal(f.db.sqlite.prepare('SELECT count(*) n FROM accountability_excuse_reviews').get().n, 0)
  assert.equal((await f.store.settings('student')).paused, true)
  assert.equal((await f.service.start(f.student, true)).settings.paused, true)
  assert.equal((await f.service.day(f.student, TODAY)).accountability_streak.current_run, 0)
  assert.deepEqual(f.db.sqlite.prepare('SELECT * FROM attendances').all(), before)
  assert.equal(f.db.sqlite.prepare("SELECT count(*) n FROM users WHERE id='student'").get().n, 1)
  await rejected(f.service.save(f.student, TODAY, { expected_revision: 0, changes: [{ item_key: 'good_deed', checked: true }] }), 'NOT_STARTED')
  assert.equal((await f.service.start(f.student)).settings.paused, false)
})
test('pure scoring never stacks performance/excuse/recovery and rejects disguised compulsory prayer policies', async () => {
  const f = await setup(), c = await f.store.catalog('initial')
  const entries = [{ item_key: 'quran_wird', mode: 'ON_DAY', performed_on: TODAY }], excuses = [{ item_key: 'quran_wird', status: 'APPROVED' }]
  assert.equal(scoreDay(c, entries, excuses).total, 20)
  c.items[0].kind = 'general'
  assert.throws(() => validateCatalog(c, false), e => e.code === 'PROTECTED_POLICY')
})

test('rejected excuses score zero and a new request can follow withdrawal', async () => {
  const f = await setup()
  let day = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'quran_wird', reason: 'سبب تجريبي', expected_revision: 0 })
  await f.service.decide(f.mentor, day.excuses[0].id, { decision: 'REJECTED', expected_revision: 0 })
  day = await f.service.day(f.student, TODAY)
  assert.equal(day.score.total, 0); assert.equal(day.score.pending, 0)
  day = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'quran_wird', reason: 'سبب آخر', expected_revision: day.revision })
  const pending = day.excuses.find(e => e.status === 'PENDING')
  await f.service.withdraw(f.student, pending.id, day.revision)
  day = await f.service.day(f.student, TODAY)
  day = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'quran_wird', reason: 'سبب جديد', expected_revision: day.revision })
  assert.equal(day.excuses.filter(e => e.status === 'PENDING').length, 1)
  assert.equal(day.score.total, 0)
})
test('deletion ledger replay removes restored old lifecycle and preserves explicit restart, account and attendance', async () => {
  const f = await setup(); await mark(f, TODAY)
  const oldSettings = f.db.sqlite.prepare("SELECT * FROM accountability_settings WHERE user_id='student'").get()
  const oldDay = f.db.sqlite.prepare("SELECT * FROM accountability_days WHERE user_id='student'").get()
  const oldEntries = f.db.sqlite.prepare("SELECT * FROM accountability_entries WHERE user_id='student'").all()
  const attendance = f.db.sqlite.prepare('SELECT * FROM attendances').all()
  const request = await f.service.requestDeletion(f.student)
  await f.service.executeDeletion(f.manager, request.id)
  await rejected(f.service.deletionLedger(f.content, 0), 'FORBIDDEN')
  const ledger = { schema_version: 1, events: (await f.service.deletionLedger(f.manager, 0)).events }
  assert.equal(ledger.events.length, 1); assert.equal(ledger.events[0].lifecycle_id, oldSettings.lifecycle_id)
  assert.deepEqual(Object.keys(ledger.events[0]).sort(), ['lifecycle_id','processed_at','request_id','sequence','user_id'])
  const insert = (table, row) => f.db.sqlite.prepare(`INSERT OR REPLACE INTO ${table}(${Object.keys(row).join(',')}) VALUES(${Object.keys(row).map(() => '?').join(',')})`).run(...Object.values(row))
  // Restore an old backup, then replay the separately kept deletion ledger twice.
  insert('accountability_settings', oldSettings); insert('accountability_days', oldDay)
  for (const row of oldEntries) insert('accountability_entries', row)
  f.db.sqlite.exec(buildRestoreSql(ledger, TODAY)); f.db.sqlite.exec(buildRestoreSql(ledger, TODAY))
  assert.equal(f.db.sqlite.prepare('SELECT count(*) n FROM accountability_days').get().n, 0)
  assert.equal((await f.store.settings('student')).paused, true)
  await f.service.start(f.student); await mark(f, TODAY)
  const fresh = f.db.sqlite.prepare("SELECT * FROM accountability_settings WHERE user_id='student'").get(); assert.notEqual(fresh.lifecycle_id, oldSettings.lifecycle_id)
  f.db.sqlite.exec(buildRestoreSql(ledger, TODAY))
  assert.equal((await f.service.day(f.student, TODAY)).score.total, 100)
  assert.equal((await f.store.settings('student')).paused, false)
  assert.deepEqual(f.db.sqlite.prepare('SELECT * FROM attendances').all(), attendance)
  assert.equal(f.db.sqlite.prepare("SELECT count(*) n FROM users WHERE id='student'").get().n, 1)
  const unsafe = structuredClone(ledger); unsafe.events[0].user_id = "x';DROP TABLE users;--"
  assert.throws(() => validateLedger(unsafe), /Invalid/)
})
test('malformed catalog payloads are rejected without server errors', async () => {
  const f = await setup(), draft = await f.service.createDraft(f.content)
  for (const value of [null, { ...draft, groups: [null] }, { ...draft, items: [null] }]) {
    await assert.rejects(f.service.saveCatalog(f.content, draft.id, value, draft.revision), e => e.status === 400)
  }
})
test('large configurable catalogs use bounded bulk queries rather than a query per content block', async () => {
  const f = await setup(), draft = await f.service.createDraft(f.content)
  for (let n = 0; n < 100; n++) draft.items.push({ key: `custom_${n}`, group_id: draft.groups[1].id, kind: 'general', label: `ورد ${n}`, action_label: 'تم', guidance: '', weight: 1, excuse_allowed: true, recovery_days: 0, archived: false, content: [{ id: `content_${n}`, kind: 'GUIDANCE', body: 'إرشاد تجريبي', source: '', reviewed: false }] })
  const batch = f.db.batch.bind(f.db), sizes = []
  f.db.batch = statements => { sizes.push(statements.length); return batch(statements) }
  const saved = await f.service.saveCatalog(f.content, draft.id, draft, draft.revision)
  assert.equal(saved.items.length, 109)
  assert.ok(Math.max(...sizes) <= 10)
  assert.equal(saved.items.at(-1).content[0].body, 'إرشاد تجريبي')
})

test('follow-up notes are visible to the learner and remain restricted to assigned staff', async () => {
  const f = await setup(), day = await f.service.submitExcuse(f.student, { date: TODAY, item_key: 'quran_wird', reason: 'سبب تجريبي', expected_revision: 0 }), id = day.excuses[0].id
  await rejected(f.service.followup(f.content, id, { note: 'غير مسموح' }), 'FORBIDDEN')
  const result = await f.service.followup(f.mentor, id, { note: 'ملاحظة مساعدة', agreed_action: 'خطوة عملية', next_review_on: '2026-12-06' })
  assert.equal(result.followups.length, 1)
  assert.equal((await f.service.readExcuse(f.student, id)).followups[0].agreed_action, 'خطوة عملية')
  await f.store.statement('DELETE FROM accountability_mentor_assignments WHERE student_id=?', 'student').run()
  await rejected(f.service.followup(f.mentor, id, { note: 'بعد سحب الإسناد' }), 'FORBIDDEN')
})
