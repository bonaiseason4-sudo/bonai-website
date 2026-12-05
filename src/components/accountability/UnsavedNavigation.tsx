import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

export function UnsavedNavigation({ dirty, save }: { dirty: boolean; save?: () => Promise<boolean | undefined> }) {
  const blocker = useBlocker(dirty)
  useEffect(() => {
    const leave = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault() }
    window.addEventListener('beforeunload', leave)
    return () => window.removeEventListener('beforeunload', leave)
  }, [dirty])
  if (blocker.state !== 'blocked') return null
  return <div className="ac-alert" role="alert"><p>لديك تغييرات لم تُحفظ. ماذا تريد قبل مغادرة الصفحة؟</p><div className="ac-actions">
    {save && <button type="button" onClick={async () => { if (await save()) blocker.proceed() }}>احفظ وانتقل</button>}
    <button type="button" onClick={() => blocker.proceed()}>تجاهل وانتقل</button><button type="button" onClick={() => blocker.reset()}>ابقَ هنا</button>
  </div></div>
}
