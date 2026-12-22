import { useState } from 'react'
import { type Garden, type GardenResult } from '../../shared/garden.ts'
import { type Seed } from '../../shared/seeds.ts'
import { art, type Submit } from './client'
import { Coins, Icon } from './ui'

export function Practice({ seed, garden, today, submit, busy, finish }: {
  seed: Seed; garden: Garden; today: string; submit: Submit; busy: boolean; finish: () => void
}) {
  const [phase, setPhase] = useState<'recall' | 'idea' | 'apply' | 'done'>('recall')
  const [variant] = useState(garden.reviews[seed.id]?.variant ?? 0)
  const [helped, setHelped] = useState(false)
  const [wrong, setWrong] = useState<number[]>([])
  const [result, setResult] = useState<GardenResult>()
  const scene = seed.scenes[variant]
  const review = garden.reviews[seed.id]
  const due = !!review && review.due <= today
  async function choose(choice: number) {
    if (choice !== scene.answer) {
      setWrong([...wrong, choice])
      return
    }
    const saved = await submit({ type: 'seed', id: seed.id, variant, choice, corrected: helped || wrong.length > 0 })
    if (saved) { setResult(saved); setPhase('done') }
  }
  return <section className="bg-practice">
    <img src={art(phase === 'done' ? 'sunflower' : 'bird')} alt="" />
    <strong className="bg-tag">{seed.title} · {{ recall: 'تذكّر', idea: 'قارن', apply: 'جرّب', done: 'طبّق' }[phase]}</strong>
    <div aria-live="polite">
      {phase === 'recall' && <>
        <h3>{seed.recall}</h3><p>فكّر قليلًا، ثم قُل إجابتك لنفسك. لا نُسجّل صوتك.</p>
        <button className="bg-primary" onClick={() => setPhase(due ? 'apply' : 'idea')}>{due ? 'جرّب من ذاكرتك' : 'قارن إجابتك'} <Icon name="book" /></button>
        <button className="bg-text" onClick={() => { setHelped(true); setPhase('idea') }}>ساعدني أتذكّر</button>
        {review && review.due > today && <small>تدريب إضافي خارج موعد المراجعة</small>}
      </>}
      {phase === 'idea' && <>
        <h3>{seed.idea}</h3><p>ما الذي تذكّرته؟ وما الذي أضفته إلى إجابتك؟</p>
        <button className="bg-primary" onClick={() => setPhase('apply')}>جرّب موقفًا</button>
      </>}
      {phase === 'apply' && <>
        <h3>{scene.question}</h3>
        {wrong.length > 0 && <p>فكّر مرة أخرى. {scene.hint}</p>}
        {scene.options.map((label, i) => <button key={label} className="bg-answer" disabled={busy || wrong.includes(i)} onClick={() => choose(i)}>{label}</button>)}
        {due && !helped && <button className="bg-text" disabled={busy} onClick={() => { setHelped(true); setPhase('idea') }}>راجع الفكرة</button>}
      </>}
      {phase === 'done' && result && <>
        <h3>أزهرت بذرتك! {result.earned > 0 && <Coins value={result.earned} plus />}</h3>
        {due && <p>{seed.idea}</p>}
        <p>{scene.why}</p><strong>{seed.tryIt}</strong>
        <p>نراجعها معًا يوم {new Date(result.garden.reviews[seed.id].due + 'T12:00:00Z').toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' })}.</p>
        <button className="bg-primary" onClick={finish}>عُد إلى البستان</button>
      </>}
    </div>
  </section>
}
