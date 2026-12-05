export type ItemKind = 'obligatory_prayer' | 'prayer' | 'quran' | 'dhikr' | 'good' | 'general'
export interface AccountabilityContent {
  id: string
  kind: 'GUIDANCE' | 'DHIKR' | 'VIRTUE'
  body: string
  source: string
  reviewed: boolean
}
export interface AccountabilityItem {
  key: string
  group_id: string
  kind: ItemKind
  label: string
  action_label: string
  guidance: string
  weight: number
  excuse_allowed: boolean
  recovery_days: number
  archived: boolean
  content: AccountabilityContent[]
}
export interface AccountabilityGroup {
  id: string
  label: string
  layout: 'tiles' | 'list'
  archived: boolean
}
export interface AccountabilityCatalog {
  id: string
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
  effective_from: string | null
  revision: number
  groups: AccountabilityGroup[]
  items: AccountabilityItem[]
  published_keys?: string[]
}
export interface AccountabilityEntry {
  item_key: string
  mode: 'ON_DAY' | 'RECOVERY'
  performed_on: string
}
export type ExcuseStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN'
export interface AccountabilityExcuse {
  id: string
  user_id: string
  local_date: string
  item_key: string
  status: ExcuseStatus
  reason: string
  response: string
  revision: number
  submitted_at: string
  reviewed_at: string | null
  user_name?: string
  item_label?: string
  day_revision?: number
  reviews?: { from_status: string; to_status: string; response: string; created_at: string; reviewer_name: string }[]
  followups?: { id: string; note: string; agreed_action: string; next_review_on: string | null; created_at: string; author_name: string }[]
}
export interface AccountabilityScore {
  total: number
  on_day: number
  recovery: number
  excused: number
  pending: number
}
export interface AccountabilityStreak {
  current_run: number
  best_run: number
  today_complete: boolean
  anchor_date: string
  period_start: string
  computed_at: string
}
export interface AccountabilityCapabilities {
  program_manager: boolean
  catalog_edit: boolean
  catalog_publish: boolean
  mentor: boolean
}
export interface AccountabilitySettings { started_on: string; paused: boolean }
export interface AccountabilityDay {
  date: string
  today: string
  editable: boolean
  server_now: string
  revision: number
  catalog: AccountabilityCatalog
  entries: AccountabilityEntry[]
  excuses: AccountabilityExcuse[]
  score: AccountabilityScore
  accountability_streak: AccountabilityStreak
  settings: AccountabilitySettings | null
  capabilities: AccountabilityCapabilities
}
export interface RecoveryCandidate {
  original_date: string
  item_key: string
  label: string
  weight: number
  deadline: string
  revision: number
  recovered: boolean
  pending_excuse: boolean
}
export interface DeletionRequest { id: string; user_id: string; requested_at: string; due_at: string; status: 'PENDING' | 'COMPLETED'; processed_at: string | null; user_name?: string }
