import { useId, useRef, useState } from 'react'

export function CoinsComingSoon() {
  const [open, setOpen] = useState(false), [dismissed, setDismissed] = useState(false)
  const panelId = useId(), trigger = useRef<HTMLButtonElement>(null)
  if (dismissed) return null
  return <aside className="coins-float" aria-label="قريبًا في بنيّ" onKeyDown={event => { if (event.key === 'Escape' && open) { setOpen(false); trigger.current?.focus() } }}>
    {open && <div className="coins-float__message" id={panelId} role="region" aria-label="العملات القادمة"><strong>العملات قادمة إلى بنيّ! ✨</strong><p>كيف ستجمعها؟ وماذا ستفعل بها؟<br />ترقّب المفاجأة… سنكشف التفاصيل قريبًا!</p></div>}
    <div className="coins-float__actions">
      <button ref={trigger} className="coins-float__trigger" type="button" aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(value => !value)}><span className="coins-float__coin" aria-hidden="true">🪙</span><span>العملات <small>قريبًا</small></span><span aria-hidden="true">✨</span></button>
      <button className="coins-float__dismiss" type="button" aria-label="إخفاء تنويه العملات" onClick={() => setDismissed(true)}>×</button>
    </div>
  </aside>
}
