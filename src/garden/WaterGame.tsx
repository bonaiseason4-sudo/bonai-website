import { useState } from 'react'
import { flow, LEVELS, N, E, S, W, rotate, waterBoard } from '../../shared/water.ts'
import { type Submit } from './client'
import { Coins, Icon } from './ui'

const directions = [
  [N, 'أعلى', '50 0'], [E, 'يمين', '100 50'], [S, 'أسفل', '50 100'], [W, 'يسار', '0 50'],
] as const
function Pipe({ mask, wet }: { mask: number; wet: boolean }) {
  const [a, b] = directions.filter(([side]) => side & mask)
  const d = `M${a[2]} Q50 50 ${b[2]}`
  return <svg viewBox="0 0 100 100" aria-hidden="true" fill="none">
    <path stroke="#946335" strokeWidth="42" d={d} />
    <path stroke="#ffdc92" strokeWidth="36" d={d} />
    <path stroke={wet ? '#158ccc' : '#b77e46'} strokeWidth="24" d={d} />
    <path stroke={wet ? '#80ecff' : '#d69e5c'} strokeWidth="12" d={d} />
    {wet && <path className="bg-flow" stroke="white" strokeWidth="5" strokeDasharray="9 22" d={d} />}
  </svg>
}

export function WaterGame({ level, submit, busy, go, practice, close }: {
  level: number; submit: Submit; busy: boolean; go: (level: number) => void; practice: () => void; close: () => void
}) {
  const [board] = useState(() => waterBoard(level))
  const [tiles, setTiles] = useState(board.start)
  const [hint, setHint] = useState<number>()
  const [earned, setEarned] = useState<number>()
  const { wet, won } = flow(tiles, board.size)
  async function save(next: number[]) {
    const result = await submit({ type: 'water', level, tiles: next })
    if (result) setEarned(result.earned)
  }
  function turn(i: number) {
    const next = tiles.slice()
    next[i] = rotate(next[i])
    setTiles(next)
    setHint(undefined)
    if (flow(next, board.size).won) void save(next)
  }
  function help() {
    setHint(board.path.find(i => tiles[i] !== board.solution[i]))
  }
  return <section className="bg-water">
    <strong className="bg-tag">المرحلة {level.toLocaleString('ar-EG')} من {LEVELS.toLocaleString('ar-EG')}</strong>
    <p>{won ? 'وصل الماء إلى الجذور!' : hint !== undefined ? 'لفّ القطعة المضيئة حتى يتّصل المجرى.' : 'المس القطعة لتدور. أوصل الماء إلى الشجرة.'}</p>
    <div className="bg-board" dir="ltr" style={{ gridTemplateColumns: `repeat(${board.size}, minmax(0,1fr))` }}>
      <Icon name="drop" size={30}/>
      <div className="bg-grid" style={{ gridTemplateColumns: `repeat(${board.size}, 1fr)` }}>
        {tiles.map((mask, i) => <button key={i} disabled={won || busy} className={hint === i ? 'hint' : ''}
          onClick={() => turn(i)}
          aria-label={`صف ${Math.floor(i / board.size) + 1} عمود ${i % board.size + 1} من اليسار، ${directions.filter(([bit]) => bit & mask).map(d => d[1]).join(' و')}${wet.has(i) ? '، فيه ماء' : ''}${hint === i ? '، اقتراح' : ''}`}>
          <Pipe mask={mask} wet={wet.has(i)} />
        </button>)}
      </div>
      <Icon name="seed" size={32}/>
    </div>
    {!won && <div className="bg-actions">
      <button className="bg-soft" onClick={help}>تلميح</button>
      <button className="bg-soft" onClick={() => { setTiles(board.start); setHint(undefined) }}>ابدأ من جديد</button>
    </div>}
    {won && <div aria-live="polite">
      {earned === undefined ? <button className="bg-primary" disabled={busy} onClick={() => save(tiles)}>{busy ? 'نحفظ تقدّمك…' : 'أعد محاولة الحفظ'}</button>
        : <>
          <strong>{earned ? <>سقيت شجرتك <Coins value={earned} plus /></> : 'أحسنت! مكافأة السقي مرة في اليوم.'}</strong>
          <div className="bg-actions">
            <button className="bg-primary" onClick={practice}>بذرة تعلّم</button>
            {level < LEVELS ? <button className="bg-soft" onClick={() => go(level + 1)}>المرحلة التالية</button> : <button className="bg-soft" onClick={close}>إلى البستان</button>}
          </div>
        </>}
    </div>}
  </section>
}
