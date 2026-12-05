import { apiRequest, ApiError, getToken } from '../lib/api'
import type { AccountabilityDay, AccountabilityExcuse, AccountabilityCatalog, AccountabilityCapabilities, DeletionRequest, RecoveryCandidate } from '../types/accountability'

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
    inbox: (studentId = '', offset = 0) => call<AccountabilityExcuse[]>(`${admin}/excuses?offset=${offset}${studentId ? `&student_id=${encodeURIComponent(studentId)}` : ''}`),
    decide: (id: string, decision: 'APPROVED' | 'REJECTED', response: string, expected_revision: number) => call<AccountabilityExcuse>(`${admin}/excuses/${id}/decision`, 'POST', { decision, response, expected_revision }),
    followup: (id: string, note: string, agreed_action: string, next_review_on: string) => call<AccountabilityExcuse>(`${admin}/excuses/${id}/followups`, 'POST', { note, agreed_action, next_review_on }),
    catalogs: () => call<Pick<AccountabilityCatalog, 'id' | 'status' | 'effective_from' | 'revision'>[]>(`${admin}/catalogs`),
    catalog: (id: string) => call<AccountabilityCatalog>(`${admin}/catalogs/${id}`),
    createDraft: () => call<AccountabilityCatalog>(`${admin}/catalogs`, 'POST'),
    saveCatalog: (catalog: AccountabilityCatalog) => call<AccountabilityCatalog>(`${admin}/catalogs/${catalog.id}`, 'PATCH', { catalog, expected_revision: catalog.revision }),
    publish: (catalog: AccountabilityCatalog, effective_from: string) => call<AccountabilityCatalog>(`${admin}/catalogs/${catalog.id}/publish`, 'POST', { expected_revision: catalog.revision, effective_from }),
    cancelCatalog: (catalog: AccountabilityCatalog) => call<AccountabilityCatalog>(`${admin}/catalogs/${catalog.id}/cancel`, 'POST', { expected_revision: catalog.revision }),
    staff: () => call<StaffMember[]>(`${admin}/staff`),
    updateStaff: (s: StaffMember) => call<StaffMember[]>(`${admin}/staff`, 'PUT', { username: s.username, program_manager: !!s.program_manager, catalog_edit: !!s.catalog_edit, catalog_publish: !!s.catalog_publish }),
    assignments: () => call<MentorAssignment[]>(`${admin}/assignments`),
    assign: (student_username: string, mentor_username: string) => call<MentorAssignment[]>(`${admin}/assignments`, 'PUT', { student_username, mentor_username }),
    deletionRequests: () => call<DeletionRequest[]>(`${admin}/deletion-requests`),
    executeDeletion: (id: string) => call<DeletionRequest>(`${admin}/deletion-requests/${id}/execute`, 'POST', { confirmed: true }),
  }
}
export interface StaffMember { id: string; username: string; name: string; program_manager: boolean | number; catalog_edit: boolean | number; catalog_publish: boolean | number }
export interface MentorAssignment { student_id: string; student_name: string; student_username: string; mentor_id: string; mentor_name: string }
export function accountabilityError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'انتهت الجلسة. افتح تسجيل الدخول، ثم تحقق من جلستك هنا؛ مسودتك باقية في هذه الصفحة.'
    if (error.status === 403) return 'لا تملك صلاحية هذه العملية.'
    return error.message
  }
  return 'تعذر الاتصال. لم نفقد اختياراتك؛ حاول مرة أخرى.'
}
