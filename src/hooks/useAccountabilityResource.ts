import { useCallback, useEffect, useRef, useState } from 'react'
import { accountabilityError } from '../services/accountabilityService'

export function useAccountabilityResource<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState(''), [loading, setLoading] = useState(true), [version, setVersion] = useState(0)
  const sequence = useRef(0)
  useEffect(() => {
    const counter = sequence, gen = ++counter.current; setData(null); setLoading(true); setError('')
    loader().then(value => { if (sequence.current === gen) setData(value) }).catch(e => { if (sequence.current === gen) setError(accountabilityError(e)) }).finally(() => { if (sequence.current === gen) setLoading(false) })
    return () => { counter.current++ }
  }, [loader, version])
  const reload = useCallback(() => setVersion(n => n + 1), [])
  return { data, error, loading, reload, setData, setError }
}
