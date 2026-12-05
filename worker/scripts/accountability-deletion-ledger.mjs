import { readFileSync, writeFileSync, existsSync, chmodSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { cairoDate, addMonths, validDate } from '../src/lib/accountability.ts'

export function validateLedger(value) {
  if (value?.schema_version !== 1 || !Array.isArray(value.events)) throw new Error('Invalid deletion ledger')
  for (const e of value.events) {
    if (![e.request_id, e.user_id, e.lifecycle_id].every(v => typeof v === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v)) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/.test(e.processed_at) || Number.isNaN(Date.parse(e.processed_at))) throw new Error('Invalid deletion ledger entry')
  }
  return value
}
// Only records belonging to the deleted lifecycle are purged. A later explicit
// restart and its fresh records survive replay of an earlier deletion event.
export function buildRestoreSql(ledger, today = cairoDate()) {
  if (!validDate(today)) throw new Error('Invalid cleanup date')
  validateLedger(ledger)
  const statements = ['-- Apply to a restored database BEFORE reopening application traffic.', 'PRAGMA foreign_keys=ON;']
  for (const e of ledger.events) {
    const u = `'${e.user_id}'`, at = `'${e.processed_at}'`, id = `'${e.request_id}'`, lifecycle = `'${e.lifecycle_id}'`
    statements.push(`DELETE FROM accountability_days WHERE user_id=${u} AND lifecycle_id=${lifecycle};`, `DELETE FROM accountability_access_log WHERE subject_id=${u} AND created_at<=${at};`, `DELETE FROM accountability_mentor_assignments WHERE student_id=${u} AND assigned_at<=${at};`, `UPDATE accountability_settings SET paused=1 WHERE user_id=${u} AND lifecycle_id=${lifecycle};`, `INSERT OR IGNORE INTO accountability_deletion_requests(id,user_id,requested_at,due_at,status,processed_at) SELECT ${id},${u},${at},${at},'COMPLETED',${at} WHERE EXISTS(SELECT 1 FROM users WHERE id=${u});`, `UPDATE accountability_deletion_requests SET status='COMPLETED',processed_at=${at} WHERE id=${id};`, `INSERT OR IGNORE INTO accountability_deletion_events(request_id,user_id,lifecycle_id,processed_at) VALUES(${id},${u},${lifecycle},${at});`)
  }
  statements.push(`-- Expiry cleanup generated for Cairo date ${today}; regenerate if applying on another day.`, `DELETE FROM accountability_days WHERE expires_on<='${today}';`, `DELETE FROM accountability_access_log WHERE substr(created_at,1,10)<'${addMonths(today, -12)}';`, `DELETE FROM accountability_deletion_events WHERE substr(processed_at,1,10)<'${addMonths(today, -12)}';`)
  return statements.join('\n') + '\n'
}
export async function exportLedger(api, token, previous = { schema_version: 1, events: [] }) {
  validateLedger(previous)
  const url = new URL(api)
  if (!(url.protocol === 'https:' || url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname))) throw new Error('Use HTTPS or the local test server')
  if (!token) throw new Error('Set BUNAY_ACCOUNTABILITY_TOKEN for a program-manager session')
  const events = new Map(previous.events.map(e => [e.request_id, e])); let after = 0, through
  for (;;) {
    const endpoint = new URL('/api/admin/accountability/deletion-ledger', url); endpoint.searchParams.set('after', String(after)); if (through !== undefined) endpoint.searchParams.set('through', String(through))
    const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` }, redirect: 'error' })
    if (!response.ok) throw new Error(`Ledger export failed (${response.status})`)
    const page = await response.json(); through = page.through
    validateLedger({ schema_version: 1, events: page.events })
    for (const event of page.events) events.set(event.request_id, event)
    if (page.events.length === 0) break
    const next = page.events.at(-1).sequence
    if (!Number.isSafeInteger(next) || next <= after) throw new Error('Invalid ledger pagination')
    after = next; if (after >= through) break
  }
  return { schema_version: 1, exported_at: new Date().toISOString(), events: [...events.values()].sort((a, b) => a.processed_at.localeCompare(b.processed_at)) }
}
async function main() {
  const [command, input, output] = process.argv.slice(2)
  if (!output || !['export','restore-sql'].includes(command)) throw new Error('Usage: node scripts/accountability-deletion-ledger.mjs export API_URL OUTPUT.json | restore-sql LEDGER.json OUTPUT.sql')
  if (command === 'restore-sql') writeFileSync(output, buildRestoreSql(JSON.parse(readFileSync(input, 'utf8'))), { mode: 0o600 })
  else {
    const previous = existsSync(output) ? JSON.parse(readFileSync(output, 'utf8')) : undefined
    writeFileSync(output, JSON.stringify(await exportLedger(input, process.env.BUNAY_ACCOUNTABILITY_TOKEN, previous), null, 2) + '\n', { mode: 0o600 })
  }
  chmodSync(output, 0o600)
  console.log(command === 'export' ? 'Deletion ledger saved; keep it outside D1 backups.' : 'Restore SQL saved; review and apply before reopening traffic.')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(error => { console.error(error.message); process.exitCode = 1 })
