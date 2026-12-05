import type { AccountabilityCatalog, AccountabilityEntry, AccountabilityExcuse, AccountabilityItem, AccountabilityScore, AccountabilityStreak } from '../../../shared/accountability'

export class AccountabilityError extends Error {
  status: number
  code: string
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code }
}
export function insist(condition: unknown, code: string, message: string, status = 400): asserts condition {
  if (!condition) throw new AccountabilityError(status, code, message)
}
export const CAIRO_ZONE = 'Africa/Cairo'
const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: CAIRO_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
export function cairoDate(now: string | Date = new Date()): string {
  const parts = dayFormat.formatToParts(new Date(now))
  return ['year', 'month', 'day'].map(kind => parts.find(p => p.type === kind)!.value).join('-')
}
export function validDate(date: unknown): date is string {
  return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T12:00:00Z`)) && new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date
}
export function addDays(date: string, count: number): string {
  const d = new Date(`${date}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + count); return d.toISOString().slice(0, 10)
}
export function addMonths(date: string, count: number): string {
  const d = new Date(`${date}T12:00:00Z`), day = d.getUTCDate()
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + count)
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()
  d.setUTCDate(Math.min(day, last)); return d.toISOString().slice(0, 10)
}
export function retentionStart(today: string): string {
  let date = addMonths(today, -12)
  while (addMonths(date, 12) <= today) date = addDays(date, 1)
  return date
}
export function editableDate(date: string, today: string): boolean { return validDate(date) && date <= today && date >= addDays(today, -6) }
export function activeItems(catalog: AccountabilityCatalog): AccountabilityItem[] {
  const groups = new Set(catalog.groups.filter(g => !g.archived).map(g => g.id))
  return catalog.items.filter(i => !i.archived && groups.has(i.group_id))
}
export const ORIGINAL_PRAYERS = ['prayer_fajr', 'prayer_dhuhr', 'prayer_asr', 'prayer_maghrib', 'prayer_isha']
export function allowsExcuse(item: AccountabilityItem): boolean { return item.excuse_allowed && item.kind !== 'obligatory_prayer' && !ORIGINAL_PRAYERS.includes(item.key) }
export function allowsRecovery(item: AccountabilityItem): boolean { return item.key === 'quran_wird' && item.kind === 'quran' && item.recovery_days === 6 }
export function scoreDay(catalog: AccountabilityCatalog, entries: AccountabilityEntry[], excuses: AccountabilityExcuse[]): AccountabilityScore {
  const score: AccountabilityScore = { total: 0, on_day: 0, recovery: 0, excused: 0, pending: 0 }
  for (const item of activeItems(catalog)) {
    const entry = entries.find(e => e.item_key === item.key), excuse = excuses.find(e => e.item_key === item.key && e.status !== 'WITHDRAWN')
    const source = entry?.mode === 'ON_DAY' ? 'on_day' : entry?.mode === 'RECOVERY' && allowsRecovery(item) ? 'recovery' : excuse?.status === 'APPROVED' && allowsExcuse(item) ? 'excused' : null
    if (source) { score[source] += item.weight; score.total += item.weight }
    else if (excuse?.status === 'PENDING' && allowsExcuse(item)) score.pending += item.weight
  }
  return score
}
export function computeAccountabilityStreak(scores: { date: string; total: number }[], today: string, startedOn: string, now: string): AccountabilityStreak {
  const start = [retentionStart(today), startedOn].sort().at(-1)!, complete = new Set(scores.filter(s => s.date >= start && s.date <= today && s.total === 100).map(s => s.date))
  let run = 0, best = 0
  for (let d = start; d <= today; d = addDays(d, 1)) { run = complete.has(d) ? run + 1 : 0; best = Math.max(best, run) }
  const todayComplete = complete.has(today), anchor = todayComplete ? today : addDays(today, -1)
  let current = 0
  for (let d = anchor; d >= start && complete.has(d); d = addDays(d, -1)) current++
  return { current_run: current, best_run: best, today_complete: todayComplete, anchor_date: anchor, period_start: start, computed_at: now }
}
export function text(value: unknown, max: number, required = false): string {
  insist(typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0), 'INVALID_VALUE', 'راجع النص وحدّه المسموح.')
  return value.trim()
}
export function revision(value: unknown): number { insist(Number.isInteger(value) && Number(value) >= 0, 'INVALID_REVISION', 'نسخة التعديل غير صالحة.'); return Number(value) }
export function validateCatalog(value: unknown, publishing: boolean, baseline?: AccountabilityCatalog): AccountabilityCatalog {
  insist(value && typeof value === 'object', 'INVALID_CATALOG', 'بيانات الجدول غير صالحة.')
  const v = value as AccountabilityCatalog
  insist(Array.isArray(v.groups) && Array.isArray(v.items) && v.groups.length <= 60 && v.items.length <= 200, 'INVALID_CATALOG', 'راجع مجموعات الجدول وبنوده وحجمها.')
  const ids = new Set<string>(), keys = new Set<string>(), old = new Map(baseline?.items.map(i => [i.key, i]))
  for (const g of v.groups) {
    insist(g && typeof g === 'object', 'INVALID_GROUP', 'بيانات المجموعة غير صالحة.')
    text(g.id, 80, true); text(g.label, 100, true)
    insist(!ids.has(g.id) && ['tiles', 'list'].includes(g.layout) && typeof g.archived === 'boolean', 'INVALID_GROUP', 'راجع المجموعة وترتيبها.'); ids.add(g.id)
  }
  for (const i of v.items) {
    insist(i && typeof i === 'object', 'INVALID_ITEM', 'بيانات الورد غير صالحة.')
    text(i.key, 80, true); text(i.label, 100, true); text(i.action_label, 40, true); text(i.guidance, 300)
    insist(!keys.has(i.key) && ids.has(i.group_id) && /^[a-zA-Z0-9_-]+$/.test(i.key), 'INVALID_ITEM', 'معرّف الورد أو مجموعته غير صالح.'); keys.add(i.key)
    insist(['obligatory_prayer', 'prayer', 'quran', 'dhikr', 'good', 'general'].includes(i.kind) && Number.isInteger(i.weight) && i.weight > 0 && i.weight <= 100 && typeof i.excuse_allowed === 'boolean' && typeof i.archived === 'boolean', 'INVALID_ITEM', 'راجع نوع الورد ودرجته.')
    insist(!ORIGINAL_PRAYERS.includes(i.key) || i.kind === 'obligatory_prayer', 'PROTECTED_POLICY', 'تبقى هوية الصلاة المفروضة محفوظة.')
    insist(i.kind !== 'obligatory_prayer' || !i.excuse_allowed, 'EXCUSE_NOT_ALLOWED', 'الصلوات المفروضة تسجيل أداء فقط.')
    insist(i.recovery_days === 0 || allowsRecovery(i), 'NOT_RECOVERABLE', 'الاستدراك لورد القرآن الأصلي فقط.')
    insist(!old.get(i.key) || old.get(i.key)!.kind === i.kind, 'PROTECTED_POLICY', 'نوع الورد المنشور ثابت؛ أنشئ وردًا جديدًا عند تغيير طبيعة العمل.')
    insist(Array.isArray(i.content) && i.content.length <= 12, 'INVALID_CONTENT', 'راجع محتوى الورد.')
    const contentIds = new Set<string>()
    for (const c of i.content) {
      insist(c && typeof c === 'object', 'INVALID_CONTENT', 'بيانات المحتوى غير صالحة.')
      text(c.id, 80, true); text(c.body, 4000, publishing); text(c.source, 500)
      insist(!contentIds.has(c.id) && ['GUIDANCE', 'DHIKR', 'VIRTUE'].includes(c.kind) && typeof c.reviewed === 'boolean', 'INVALID_CONTENT', 'راجع نص الورد ومصدره.'); contentIds.add(c.id)
      if (publishing && !i.archived && !v.groups.find(g => g.id === i.group_id)!.archived && c.kind !== 'GUIDANCE') insist(c.source && c.reviewed, 'CONTENT_NOT_REVIEWED', 'أكمل مصدر الذكر أو الفضيلة ومراجعتها الشرعية.')
    }
    if (publishing && !i.archived && !v.groups.find(g => g.id === i.group_id)!.archived && i.kind === 'dhikr') insist(i.content.some(c => c.kind === 'DHIKR'), 'CONTENT_REQUIRED', 'أضف نص الذكر قبل نشره.')
  }
  if (baseline) for (const item of baseline.items) insist(keys.has(item.key), 'ITEM_IN_USE', 'أرشف الورد المنشور بدل حذفه من تعريف نسخته.')
  if (publishing) insist(activeItems(v).length > 0 && activeItems(v).reduce((sum, i) => sum + i.weight, 0) === 100, 'INVALID_TOTAL', 'يجب أن يكون مجموع درجات البنود النشطة ١٠٠ قبل النشر.')
  return v
}
