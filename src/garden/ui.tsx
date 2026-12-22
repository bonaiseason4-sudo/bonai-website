import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

const icons = {
  back: <path d="M8 4l8 8-8 8M16 12H3" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  drop: <><path d="M12 2C9 7 4 11 4 15a8 8 0 0016 0c0-4-5-8-8-13Z" fill="#57cffa" stroke="#146799"/><path d="M8 14q-1 3 2 4" stroke="white"/></>,
  bag: <><rect x="4" y="5" width="16" height="17" rx="6" fill="#ed9956"/><path d="M9 5V4a3 3 0 016 0v1M8 10h8"/><rect x="7" y="14" width="10" height="5" rx="2" fill="#ffd981"/></>,
  shop: <><rect x="4" y="8" width="16" height="13" rx="2" fill="#ffd88a"/><path d="M9 21v-7h6v7" fill="#bef1e2"/><path d="M5 3h14l3 6q0 5-5 2-3 3-5 0-3 3-5 0-5 3-5-2Z" fill="#ff8563"/><path d="M9 4L8 8m7-4 1 4" stroke="#fff3cc"/></>,
  seed: <><path d="M12 21v-7Q1 16 2 5q10 0 10 9M12 11Q12 1 22 2q0 11-10 9" fill="#95d74b"/><path d="M4 21q8-6 16 0Z" fill="#f6b263"/></>,
  game: <><path d="M7 5h10c4 0 4 5 5 11 1 6-4 5-7 1H9c-3 4-8 5-7-1C3 10 3 5 7 5Z" fill="#b0cdfd"/><path d="M6 11h4M8 9v4M15 12h.3m2.4-2.4h.3"/></>,
  book: <><path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Z" fill="#ffefae"/><path d="M12 6v14M5 9h4m6 0h4M5 13h3m7 0h3"/></>,
  check: <path d="M4 12l5 5L20 6"/>,
  coin: <><circle cx="12" cy="12" r="10.5" fill="#ffcf41" stroke="#b96613"/><path d="M4.6 10A8 8 0 0113 4" stroke="#fff6a3"/><path d="M12 6l2 4 4 .5-3 3 .7 4.5-3.7-2-3.7 2 .7-4.5-3-3 4-.5Z" fill="#ee9317" stroke="#c3720f" strokeWidth=".8"/></>,
}
export function Icon({ name, size = 24 }: { name: keyof typeof icons; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}
export function Coins({ value, plus = false }: { value: number; plus?: boolean }) {
  return <span className="bg-money"><Icon name="coin" size={21} /><bdi dir="ltr">{plus && '+'}{value.toLocaleString('ar-EG')}</bdi><span className="sr-only"> عملة</span></span>
}
export function Sheet({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return createPortal(<dialog className="bg-root bg-sheet" ref={ref} aria-label={title} dir="rtl"
    onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="bg-sheet-body">
      <header><h2>{title}</h2><button className="bg-round" aria-label="إغلاق" onClick={close}><Icon name="close" /></button></header>
      {children}
    </div>
  </dialog>, document.body)
}
