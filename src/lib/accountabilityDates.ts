export function accountabilityToday(): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  return ['year', 'month', 'day'].map(k => parts.find(p => p.type === k)!.value).join('-')
}
export function shiftAccountabilityDay(date: string, n: number): string {
  const day = new Date(`${date}T12:00:00Z`); day.setUTCDate(day.getUTCDate() + n); return day.toISOString().slice(0, 10)
}
export function accountabilityDateLabel(date: string, short = false): string {
  return new Intl.DateTimeFormat('ar-EG', short ? { weekday: 'short', day: 'numeric', timeZone: 'UTC' } : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
}
export const arabicNumber = (n: number) => n.toLocaleString('ar-EG')
