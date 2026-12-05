import { apiRequest, ApiError, getToken } from '../lib/api'
import type { AccountabilityDay, AccountabilityExcuse, AccountabilityCapabilities, DeletionRequest, RecoveryCandidate } from '../types/accountability'

// A mounted screen always sends its original session. A login in another tab cannot
// accidentally send this screen's draft under a different account's token.
export function accountabilityClient(token = getToken()) {
  const call = <T>(path: string, method = 'GET', body?: unknown) => apiRequest<T>(path, { method, body, sessionToken: token })
  const own = '/api/accountability', admin = '/api/admin/accountability'
  return {
    day: (date?: string) => call<AccountabilityDay>(`${own}/day${date ? `?date=${encodeURIComponent(date)}` : ''}`),
    start: (firstVisit = false) => call<AccountabilityDay>(`${own}/start`, 'POST', { confirmed: true, first_visit: firstVisit }),
    save: (date: string, expected_revision: number, changes: { item_key: string; checked: boolean }[]) => call<AccountabilityDay>(`${own}/day/${date}`, 'PATCH', { expected_revision, changes }),
    excuse: (date: string, item_key: string, reason: string, expected_revision: number) => call<AccountabilityDay>(`${own}/excuses`, 'POST', { date, item_key, reason, expected_revision }),
    withdraw: (id: string, expected_revision: number) => call<AccountabilityDay>(`${own}/excuses/${id}/withdraw`, 'POST', { expected_revision }),
    excuses: (offset = 0) => call<AccountabilityExcuse[]>(`${own}/excuses?offset=${offset}`),
    excuseDetail: (id: string, isAdmin = false) => call<AccountabilityExcuse>(`${isAdmin ? admin : own}/excuses/${id}`),
    recovery: () => call<RecoveryCandidate[]>(`${own}/recovery`),
    recover: (original_date: string, expected_revision: number, undo = false) => call<AccountabilityDay>(`${own}/recovery${undo ? '/undo' : ''}`, 'POST', { original_date, expected_revision, confirm_separate: true }),
    deletion: () => call<DeletionRequest | null>(`${own}/deletion-request`),
    requestDeletion: () => call<DeletionRequest>(`${own}/deletion-requests`, 'POST', { confirmed: true }),
    capabilities: () => call<AccountabilityCapabilities>(`${own}/capabilities`),

  }
}
export function accountabilityError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'انتهت الجلسة. افتح تسجيل الدخول، ثم تحقق من جلستك هنا؛ مسودتك باقية في هذه الصفحة.'
    if (error.status === 403) return 'لا تملك صلاحية هذه العملية.'
    return error.message
  }
  return 'تعذر الاتصال. لم نفقد اختياراتك؛ حاول مرة أخرى.'
}
