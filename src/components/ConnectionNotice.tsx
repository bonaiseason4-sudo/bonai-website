import { useEffect, useState } from 'react'
import '../styles/pwa.css'

export function ConnectionNotice() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return <div role="status" aria-live="polite">{!online && <div className="connection-notice">
    أنت الآن بدون إنترنت 🌿 الدروس وحفظ تقدّمك يحتاجان اتصالًا. اتصل بالإنترنت ثم أعد تحميل الصفحة لنكمل معًا.
  </div>}</div>
}
