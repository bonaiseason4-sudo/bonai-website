import { useState } from 'react'
import { catalog, slots, slotKeys, type Garden, type Item, type Slot } from '../../shared/garden.ts'
import { art, type Submit } from './client'
import { Coins, Icon } from './ui'

export function Shop({ garden, initial, bag, submit, busy, finish, shop }: {
  garden: Garden; initial?: Slot; bag: boolean; busy: boolean; submit: Submit; finish: (message: string) => void; shop: () => void
}) {
  const [slot, setSlot] = useState(initial)
  const [item, select] = useState<Item>()
  const items = catalog.filter(i => (!slot || i.slot === slot) && (!bag || garden.owned.includes(i.id)))
  async function apply(target: Item, type: 'buy' | 'place' | 'store') {
    const saved = await submit({ type, id: target.id, price: target.price })
    if (saved) finish(type === 'store' ? 'حفظناه في حقيبتك' : `أضفنا ${target.name} إلى بستانك!`)
  }
  if (item) return <section className="bg-practice">
    <img src={art(item.id)} alt="" />
    <h3>تشتري {item.name}؟</h3>
    <p>سيتبقّى معك <Coins value={garden.balance - item.price} />.</p>
    {garden.placed[item.slot] && <p>سنحفظ {catalog.find(i => i.id === garden.placed[item.slot])?.name} في حقيبتك.</p>}
    <button className="bg-primary" disabled={busy} onClick={() => apply(item, 'buy')}>تأكيد الشراء <Coins value={item.price} /></button>
    <button className="bg-text" disabled={busy} onClick={() => select(undefined)}>رجوع</button>
  </section>
  return <>
    <div className="bg-balance">رصيدك <Coins value={garden.balance} /></div>
    <div className="bg-filters">
      <button aria-pressed={!slot} onClick={() => setSlot(undefined)}>الكل</button>
      {slotKeys.map(s => <button key={s} aria-pressed={slot === s} onClick={() => setSlot(s)}>{slots[s]}</button>)}
    </div>
    {!items.length && <p>ليس لديك شيء هنا بعد.</p>}
    <div className="bg-items">
      {items.map(i => {
        const owned = garden.owned.includes(i.id)
        const placed = garden.placed[i.slot] === i.id
        return <article key={i.id}>
          <img src={art(i.id)} alt="" />
          <strong>{i.name}</strong>
          {owned ? <button className="bg-soft" disabled={busy} onClick={() => apply(i, placed ? 'store' : 'place')}>
            {placed ? <><Icon name="check" size={18} />إلى الحقيبة</> : 'ضع في البستان'}
          </button> : <button className="bg-primary" disabled={busy || i.price > garden.balance} aria-label={`شراء ${i.name} مقابل ${i.price} عملة`} onClick={() => select(i)}>
            <Coins value={i.price} />
          </button>}
        </article>
      })}
    </div>
    {bag ? <button className="bg-primary" onClick={shop}>تصفّح المتجر</button> : <p>هل تحتاج عملات؟ جرّب بذرة تعلّم أو لغز السقي.</p>}
  </>
}
