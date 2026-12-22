import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { SQLiteD1 } from './sqlite-d1.mjs'
import { GardenStore } from '../src/models/garden.model.ts'
import { gardenAction } from '../src/services/garden.service.ts'
import { catalog, gardenDay, newGarden, rewards } from '../../shared/garden.ts'
import { afterReview, nextSeed, seeds } from '../../shared/seeds.ts'
import { solved, flow, waterBoard, LEVELS } from '../../shared/water.ts'

const today = '2026-12-22'
function fixture(t) {
  const db = new SQLiteD1()
  t.after(() => db.sqlite.close())
  const dir = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(dir).filter(name => name.endsWith('.sql')).sort()) {
    db.sqlite.exec(readFileSync(new URL(file, dir), 'utf8'))
  }
  db.sqlite.exec("INSERT INTO users(id,username,password_hash) VALUES ('one','one','test'),('two','two','test')")
  const store = new GardenStore(db)
  const act = (action, day = today, user = 'one') => gardenAction(store, user, action, new Date(day + 'T10:00:00Z'))
  const open = id => act({ type: 'open' }, today, id)
  const sum = () => db.sqlite.prepare("SELECT sum(amount) total FROM garden_coins WHERE user_id='one'").get().total
  return { db, store, act, open, sum }
}
const buy = id => ({ type: 'buy', id, price: catalog.find(i => i.id === id).price })
const water = level => ({ type: 'water', level, tiles: waterBoard(level).solution })
const attempt = (s, variant = 0, corrected = false) => ({ type: 'seed', id: s.id, variant, choice: s.scenes[variant].answer, corrected })

test('catalog art, scene answers, ids and daily calendar are coherent', () => {
  for (const item of catalog) assert(existsSync(new URL('../../src/garden/art/' + item.id + '.webp', import.meta.url)))
  for (const list of [catalog, seeds]) assert.equal(new Set(list.map(i => i.id)).size, list.length)
  for (const seed of seeds) for (const scene of seed.scenes) assert(scene.options[scene.answer] && scene.why)
  assert.equal(gardenDay(new Date('2026-12-22T22:00Z')), '2026-12-23')
  assert.equal(gardenDay(new Date('2026-07-22T21:00Z')), '2026-07-23')
})
test('30 deterministic, initially dry goals, solvable by rotation and safe against row wrapping', () => {
  for (let i = 1; i <= LEVELS; i++) {
    const board = waterBoard(i)
    assert.deepEqual(board, waterBoard(i))
    assert(!solved(i, board.start))
    assert(solved(i, board.solution))
    assert(!solved(i, [15, ...board.solution.slice(1)]))
    assert(!solved(i, [...board.solution, 3]))
  }
  assert(!flow([3, 10, 10, 10, 10, 10, 10, 10, 12], 3).won)
  assert(!solved(0, []))
  assert(!solved(LEVELS + 1, []))
})
test('readiness and isolation, daily watering and unlocked progression', async t => {
  const { open, act, sum } = fixture(t)
  await Promise.all([open(), open()])
  await assert.rejects(act(water(2)), /INVALID_SOLUTION/)
  await assert.rejects(act({ type: 'water', level: 1, tiles: waterBoard(1).start }), /INVALID_SOLUTION/)
  const answers = await Promise.all([act(water(1)), act(water(1))])
  assert.equal(answers[0].earned + answers[1].earned, rewards.water)
  for (let i = 2; i <= LEVELS; i++) assert.equal((await act(water(i))).earned, 0)
  assert.equal((await act(water(1), '2026-12-23')).garden.completed, LEVELS)
  assert.equal(sum(), rewards.welcome + 2 * rewards.water)
  assert.deepEqual((await open('two')).garden, newGarden())
})
test('client cannot set price, grant coins, equip unowned items, or buy beyond available balance', async t => {
  const { open, act, sum } = fixture(t)
  await open()
  await assert.rejects(act({ ...buy('kitten'), price: -100 }), /PRICE_CHANGED/)
  await assert.rejects(act({ ...buy('kitten'), balance: 500 }), /LOW_BALANCE/)
  await assert.rejects(act({ type: 'place', id: 'kitten' }), /INVALID_ACTION/)
  await assert.rejects(act({ type: 'buy', id: '__proto__' }), /UNKNOWN_ITEM/)
  await assert.rejects(act(null), /UNKNOWN_ITEM/)
  const both = await Promise.allSettled([act(buy('tulips')), act(buy('lantern'))])
  assert.equal(both.filter(x => x.status === 'fulfilled').length, 1)
  const { garden } = await open()
  assert.equal(garden.balance, sum())
  assert(sum() >= 0)
  const id = garden.owned.at(-1)
  await assert.rejects(act(buy(id)), /ALREADY_OWNED/)
  const stored = await act({ type: 'store', id })
  assert.deepEqual(stored.garden.placed, { friend: 'bunny' })
  assert.deepEqual((await act({ type: 'place', id })).garden, garden)
})
test('delayed review, error correction, one daily learning award and no guessing credit for wrong answer', async t => {
  const { open, act, sum } = fixture(t)
  const [first, second] = seeds
  await open()
  const a = attempt(first)
  await assert.rejects(act({ ...a, choice: -1 }), /TRY_AGAIN/)
  assert.equal(sum(), rewards.welcome)
  const result = await act(a)
  assert.equal(result.earned, rewards.seed)
  assert.equal(result.garden.reviews[first.id].due, '2026-12-23')
  await assert.rejects(act(a), /REOPEN/)
  assert.deepEqual((await act(attempt(first, 1))).garden, result.garden)
  assert.equal((await act(attempt(second))).earned, 0)
  const next = await act(attempt(first, 1), '2026-12-23')
  assert.equal(next.garden.reviews[first.id].due, '2026-12-26')
  assert.equal(nextSeed(next.garden.reviews, '2026-12-24').id, second.id)
  const early = await act(attempt(first), '2026-12-24')
  assert.equal(early.earned, 0)
  assert.deepEqual(early.garden, next.garden)
  const corrected = await act(attempt(first, 0, true), '2026-12-26')
  assert.equal(corrected.garden.reviews[first.id].due, '2026-12-27')
  assert.equal(sum(), corrected.garden.balance)
  assert.equal(afterReview({ step: 4, variant: 0 }, '2026-12-30', false).due, '2027-01-29')
})
test('ledger and snapshot roll back as one, deletion cascades', async t => {
  const { db, open, act, sum } = fixture(t)
  await open()
  db.sqlite.exec("CREATE TRIGGER fail_update BEFORE UPDATE ON gardens BEGIN SELECT RAISE(ABORT,'rollback test'); END")
  await assert.rejects(act(buy('tulips')), /rollback test/)
  assert.equal(sum(), rewards.welcome)
  assert.deepEqual((await open()).garden, newGarden())
  db.sqlite.exec("DELETE FROM users WHERE id='one'")
  assert.equal(sum(), null)
  assert.equal(db.sqlite.prepare('SELECT count(*) n FROM gardens').get().n, 0)
})
