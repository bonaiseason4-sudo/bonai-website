import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, getToken } from '../lib/api'
import { getCurrentUser } from '../services/authService'
import { accountabilityClient, accountabilityError } from '../services/accountabilityService'
import type { AccountabilityDay } from '../types/accountability'

export function useAccountability(userId: string) {
  const client = useRef(accountabilityClient())
  const [day, setDay] = useState<AccountabilityDay | null>(null)
  const [draft, setDraft] = useState<string[]>([])
  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false)
  const [error, setError] = useState(''), [sessionExpired, setSessionExpired] = useState(false)
  const [saved, setSaved] = useState(false)
  const [conflict, setConflict] = useState<AccountabilityDay | null>(null)
  const sequence = useRef(0), alive = useRef(true)
  const original = useMemo(() => day?.entries.filter(e => e.mode === 'ON_DAY').map(e => e.item_key) ?? [], [day])
  const dirty = [...draft].sort().join('|') !== [...original].sort().join('|')
  const accept = useCallback((value: AccountabilityDay) => { setDay(value); setDraft(value.entries.filter(e => e.mode === 'ON_DAY').map(e => e.item_key)); setConflict(null); setError('') }, [])
  const load = useCallback(async (date?: string) => {
    const generation = ++sequence.current; setLoading(true); setError(''); setDay(null); setSaved(false)
    try {
      let value = await client.current.day(date)
      // Opening the table starts a first visit directly. A deleted/paused
      // follow-up still needs an explicit restart and is never resumed here.
      if (!value.settings && alive.current && generation === sequence.current) {
        value = await client.current.start(true)
        if (date && date !== value.date) value = await client.current.day(date)
      }
      if (alive.current && generation === sequence.current) accept(value)
    }
    catch (e) { if (alive.current && generation === sequence.current) { setError(accountabilityError(e)); setSessionExpired(e instanceof ApiError && e.status === 401) } }
    finally { if (alive.current && generation === sequence.current) setLoading(false) }
  }, [accept])
  useEffect(() => { const generation = sequence; alive.current = true; void load(); return () => { alive.current = false; generation.current++ } }, [load, userId])
  async function run(action: () => Promise<AccountabilityDay>) {
    if (saving) return
    const generation = sequence.current; setSaving(true); setError('')
    try { const value = await action(); if (alive.current && generation === sequence.current) { accept(value); setSaved(true); return true } return false }
    catch (e) {
      if (!alive.current || generation !== sequence.current) return false
      setError(accountabilityError(e)); setSessionExpired(e instanceof ApiError && e.status === 401)
      if (e instanceof ApiError && e.status === 409 && day) {
        try { const latest = await client.current.day(day.date); if (alive.current && generation === sequence.current) setConflict(latest) } catch { /* Keep the draft until an explicit reload. */ }
      }
      return false
    } finally { if (alive.current && generation === sequence.current) setSaving(false) }
  }
  async function resumeSession() {
    setError('')
    try {
      const user = await getCurrentUser()
      if (!alive.current) return
      if (!user) { setError('لم يكتمل تسجيل الدخول بعد. مسودتك باقية؛ أكمل الدخول ثم حاول التحقق مجددًا.'); return }
      if (user.id !== userId) { setDay(null); setDraft([]); setConflict(null); setError('تغيّر الحساب. أعد فتح الصفحة لمتابعة حسابك الحالي.'); return }
      client.current = accountabilityClient(getToken()); setSessionExpired(false)
      if (day) { const latest = await client.current.day(day.date); if (alive.current) { if (dirty) setConflict(latest); else accept(latest) } }
      else await load()
    } catch (e) { if (alive.current) setError(accountabilityError(e)) }
  }
  useEffect(() => {
    const refresh = () => { if (!document.hidden && !dirty && !saving) void load(day?.date) }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [dirty, saving, load, day?.date])
  return { client: client.current, day, draft, loading, saving, saved, error, sessionExpired, conflict, dirty, accept, load, run, resumeSession,
    toggle: (key: string) => { setSaved(false); setDraft(before => before.includes(key) ? before.filter(k => k !== key) : [...before, key]) },
    save: () => day && run(() => client.current.save(day.date, day.revision, [...new Set([...original, ...draft])].filter(key => original.includes(key) !== draft.includes(key)).map(item_key => ({ item_key, checked: draft.includes(item_key) })))),
  }
}
