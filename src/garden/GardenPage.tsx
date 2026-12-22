import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { catalog, gardenDay, rewards, slots, slotKeys, type GardenResult, type Slot } from '../../shared/garden.ts'
import { nextSeed, seeds, type Seed } from '../../shared/seeds.ts'
import { LEVELS } from '../../shared/water.ts'
import { useAuth } from '../hooks/useAuth'
import { ApiError } from '../lib/api'
import { art, gardenClient, type Submit } from './client'
import { Coins, Icon, Sheet } from './ui'
import { Practice } from './Practice'
import { Shop } from './Shop'
import { WaterGame } from './WaterGame'
import './garden.css'

const titles = { shop: 'متجر البستان', bag: 'حقيبتي', wallet: 'عملاتي', games: 'ألعاب البستان', water: 'اسقِ شجرتك', journal: 'بذور التعلّم', seed: 'بذرة تعلّم' }
type Panel = keyof typeof titles

export default function GardenPage() {
  const { loading, user, available } = useAuth()
  const [params] = useSearchParams()
  const linked = seeds.find(seed => seed.id === params.get('seed'))
  return <main dir="rtl" className="bg-root bg-page">
    {loading ? <p>لحظة ونفتح البستان…</p> : <Garden key={user?.id ?? 'guest'} signedIn={!!user} available={available} linked={linked} />}
  </main>
}

function Garden({ signedIn, available, linked }: { signedIn: boolean; available: boolean; linked?: Seed }) {
  const [client] = useState(() => gardenClient(signedIn))
  const [state, setState] = useState<GardenResult>()
  const [panel, setPanel] = useState<Panel | undefined>(linked ? 'seed' : undefined)
  const [seed, setSeed] = useState(linked)
  const [level, setLevel] = useState(1)
  const [filter, setFilter] = useState<Slot>()
  const [error, setError] = useState('')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)

  // Refresh when returning to the tab or crossing Cairo midnight. Don't replace
  // a board or a practice attempt while the child is interacting with a sheet.
  const currentDay = state?.today
  useEffect(() => {
    if (panel && currentDay) return
    const abort = new AbortController()
    let reading = false
    const refresh = async () => {
      if (reading || lock.current) return
      reading = true
      try {
        const data = await client.send({ type: 'open' }, abort.signal)
        if (!abort.signal.aborted && !lock.current) {
          setState(data)
          setError('')
        }
      } catch {
        if (!abort.signal.aborted) setError('تعذّر تحديث بستانك. تحقّق من الاتصال وأعد المحاولة.')
      } finally {
        reading = false
      }
    }
    if (!currentDay || currentDay !== gardenDay()) void refresh()
    const checkDay = window.setInterval(() => {
      if (!document.hidden && currentDay && currentDay !== gardenDay()) void refresh()
    }, 60000)
    window.addEventListener('focus', refresh)
    return () => {
      abort.abort()
      window.clearInterval(checkDay)
      window.removeEventListener('focus', refresh)
    }
  }, [client, currentDay, panel])

  useEffect(() => {
    if (!note) return
    const timer = window.setTimeout(() => setNote(''), 3200)
    return () => clearTimeout(timer)
  }, [note])

  const submit: Submit = async action => {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      const result = await client.send(action)
      setState(result)
      return result
    } catch (e) {
      setError(e instanceof ApiError && e.status < 500
        ? 'قد يكون بستانك تغيّر على جهاز آخر أو انتهت الجلسة. أعد فتح البستان.'
        : 'لم نتأكّد من الحفظ. تحقّق من اتصالك وحاول مجددًا.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  function open(page?: Panel, slot?: Slot) {
    setError('')
    setNote('')
    setFilter(slot)
    setPanel(page)
  }
  function finish(message: string) { open(); setNote(message) }
  function practice(target: Seed) { setSeed(target); open('seed') }
  function play(target: number) { setLevel(target); open('water') }
  const retry = <div role="alert" className="bg-notice">{error} <button className="bg-text" onClick={() => window.location.reload()}>إعادة فتح البستان</button></div>
  if (!state) return <div>{error ? retry : <p>نجهّز بستانك…</p>}<Link to="/">العودة إلى بُنيّ</Link></div>

  const { garden, today } = state
  const recommended = nextSeed(garden.reviews, today)
  const studied = garden.studied === today
  const watered = garden.watered === today
  const due = !garden.reviews[recommended.id] || garden.reviews[recommended.id].due <= today
  const nextLevel = garden.completed === LEVELS ? 1 : garden.completed + 1
  return <div className="bg-shell">
    <section className="bg-land" aria-label="بستاني">
      <img className="bg-art" src={art('orchard')} alt="شجرة تفاح في بستان يطلّ على النيل" />
      <header className="bg-hud">
        <Link className="bg-round" to="/" aria-label="العودة إلى بُنيّ"><Icon name="back" /></Link>
        <h1>بستاني</h1>
        <button onClick={() => open('wallet')} aria-label={`رصيدي ${garden.balance} عملة`}><Coins value={garden.balance} /></button>
      </header>
      <span aria-hidden="true" className="bg-butterfly"><i/><i/></span>
      <span aria-hidden="true" className="bg-butterfly second"><i/><i/></span>
      <button className="bg-tree" aria-label="اسقِ شجرتك" onClick={() => play(nextLevel)}>
        <span className="bg-round"><Icon name={watered ? 'check' : 'drop'} /></span>
      </button>
      {slotKeys.map(slot => {
        const id = garden.placed[slot]
        const item = catalog.find(i => i.id === id)
        return <button key={slot} className={`bg-slot spot-${slot}`} onClick={() => open('shop', slot)}
          aria-label={item ? `تغيير ${item.name}` : `أضف ${slots[slot]}`}>
          {item ? <img key={item.id} src={art(item.id)} alt="" /> : <span className="bg-round"><Icon name="plus" /></span>}
        </button>
      })}
      <button className="bg-blooms" aria-label="بذور التعلّم" onClick={() => open('journal')}>
        {seeds.filter(s => garden.reviews[s.id]).map((s, i) => <svg key={s.id} viewBox="0 0 32 44" aria-hidden="true">
          <path d="M16 42V16M16 39Q5 40 3 30Q14 30 16 39M16 34Q28 34 29 25Q19 25 16 34" fill="#589927" stroke="#357528" strokeWidth="2"/>
          {[0,72,144,216,288].map(angle => <circle key={angle} transform={`rotate(${angle} 16 16)`} cx="16" cy="8" r="7" fill={['#fff','#ff848d','#fff393'][i%3]} />)}
          <circle cx="16" cy="16" r="6" fill="#fcae26"/>
        </svg>)}
      </button>
      <div className="bg-note" role="status">{note && <span>{note}</span>}</div>
    </section>

    <section className="bg-controls" aria-label="أنشطة بستاني">
      <div className="bg-intro"><small>وَاحَة بُنَيّ</small><h2>بستاني</h2><p>تعلّم فكرة، وازرع زهرة، واجعل بستانك يشبهك.</p></div>
      <button className="bg-mission" onClick={() => practice(recommended)}>
        <img src={art('sunflower')} alt="" />
        <span><small>{!due ? 'تدريب إضافي' : garden.reviews[recommended.id] ? 'حان وقت المراجعة' : 'بذرة تعلّم'}</small><strong>{recommended.title}</strong></span>
        {!studied && due ? <Coins value={rewards.seed} plus /> : <Icon name="book" size={30} />}
      </button>
      <nav aria-label="أنشطة البستان">
        <button onClick={() => open('journal')}><Icon name="seed" size={32} />بذوري</button>
        <button onClick={() => open('games')}><Icon name="game" size={32} />الألعاب</button>
        <button onClick={() => open('shop')}><Icon name="shop" size={32} />المتجر</button>
        <button onClick={() => open('bag')}><Icon name="bag" size={32} />حقيبتي</button>
      </nav>
      <div className="bg-account">
        {signedIn ? 'تقدّمك محفوظ في حسابك' : <>
          {client.temporary ? 'الحفظ غير متاح. التجربة مؤقتة.' : 'بستان زائر على هذا الجهاز فقط'}
          {available && <> · <Link to="/login" state={{ from: '/garden' }}>دخول لبستان حسابك</Link></>}
        </>}
      </div>
    </section>

    {error && !panel && retry}
    {panel && <Sheet key={panel} title={titles[panel]} close={() => { if (!busy) open() }}>
      {error && retry}
      {(panel === 'shop' || panel === 'bag') && <Shop garden={garden} initial={filter} bag={panel === 'bag'} busy={busy} submit={submit} finish={finish} shop={() => open('shop')} />}
      {panel === 'wallet' && <section className="bg-practice">
        <h3>معك <Coins value={garden.balance} /></h3>
        <p>تبدأ بـ {rewards.welcome.toLocaleString('ar-EG')} عملة هدية. استخدمها لتزيّن بستانك. نقاط دروسك تبقى معك.</p>
        <p>كل يوم بتوقيت القاهرة</p>
        <button className="bg-answer" onClick={() => open('journal')}>بذرة جديدة أو مراجعة مستحقّة {studied ? '✓' : <Coins value={rewards.seed} plus />}</button>
        <button className="bg-answer" onClick={() => play(nextLevel)}>أول لغز سقي {watered ? '✓' : <Coins value={rewards.water} plus />}</button>
        <p>لا تخسر شيئًا لو غبت. العب وراجع متى أحببت.</p>
        {!signedIn && <small>بستان الزائر منفصل ولا ينتقل إلى الحساب.</small>}
      </section>}
      {panel === 'games' && <>
        <button className="bg-answer" onClick={() => open('journal')}><Icon name="book" /> بذور التعلّم · مواقف من حياتك</button>
        <button className="bg-answer" onClick={() => play(nextLevel)}><Icon name="drop" /> اسقِ شجرتك {!watered && <Coins value={rewards.water} plus />}</button>
        <h3>مراحل السقي</h3>
        <div className="bg-levels">{Array.from({ length: LEVELS }, (_, i) => <button key={i} disabled={i > garden.completed} className={i === garden.completed ? 'bg-primary' : 'bg-soft'} onClick={() => play(i + 1)}>
          {(i + 1).toLocaleString('ar-EG')}{i < garden.completed && ' ✓'}
        </button>)}</div>
      </>}
      {panel === 'water' && <WaterGame key={level} level={level} submit={submit} busy={busy} go={play} practice={() => practice(recommended)} close={() => open()} />}
      {panel === 'journal' && <>
        <p>كل فكرة تتدرّب عليها تُنبت زهرة. اضغط على بذرة لتجربتها.</p>
        {seeds.map(s => {
          const review = garden.reviews[s.id]
          return <button key={s.id} className="bg-answer" onClick={() => practice(s)}>
            <Icon name={review ? 'seed' : 'book'} />{s.title}
            <small>{!review ? 'جديدة' : review.due <= today ? 'راجع الآن' : 'نراجع ' + new Date(review.due + 'T12:00:00Z').toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' })}</small>
          </button>
        })}
      </>}
      {panel === 'seed' && seed && <Practice seed={seed} garden={garden} today={today} submit={submit} busy={busy} finish={() => finish('أحسنت! جرّب الفكرة اليوم.')} />}
    </Sheet>}
  </div>
}
