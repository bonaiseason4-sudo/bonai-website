// Build a temporary SSR module so Vite resolves the same assets/globs as the app.
// No dev server, account, browser or remote DB required.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'vite'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { mkdtemp, rm } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

test('guest persistence, session isolation, catalog art, and rendered activity markup', async t => {
  const outDir = await mkdtemp(resolve('node_modules/.garden-test-'))
  t.after(() => rm(outDir, { recursive: true, force: true }))
  const entry = resolve('scripts/garden-test-entry.js')
  await build({
    logLevel: 'error', configFile: false, envFile: false, plugins: [react(), {
      name: 'garden-tests',
      resolveId(id) { if (id === entry) return id },
      load(id) {
        if (id === entry) return ['src/garden/client.ts','shared/garden.ts','shared/seeds.ts','src/garden/Shop.tsx','src/garden/Practice.tsx','src/garden/WaterGame.tsx'].map(file => `export * from "/${file}"`).join('\n')
      },
    }],
    build: { ssr: entry, outDir, rollupOptions: { output: { entryFileNames: 'tests.mjs' } } },
  })
  const m = await import(pathToFileURL(resolve(outDir, 'tests.mjs')))
  const data = new Map()
  globalThis.localStorage = { getItem: k => data.get(k), setItem: (k,v) => data.set(k,v) }
  t.after(() => { delete globalThis.localStorage })
  const guest = m.gardenClient(false)
  const open = { type: 'open' }
  const { garden, today } = await guest.send(open)
  const item = m.catalog.find(i => i.id === 'tulips')
  const saved = await guest.send({ type: 'buy', id: item.id, price: item.price })
  assert.equal(saved.garden.balance, garden.balance - item.price)
  assert.deepEqual(await m.gardenClient(false).send(open), saved)
  data.set('bunay.token', 'test-session')
  const account = m.gardenClient(true)
  data.set('bunay.token', 'different-session')
  await assert.rejects(account.send(open), /Account changed/)
  localStorage.getItem = () => { throw Error('Storage unavailable') }
  const temp = m.gardenClient(false)
  await temp.send(open)
  assert(temp.temporary)
  assert.deepEqual((await temp.send(open)).garden, m.newGarden())
  for (const level of [1, 7, 19]) {
    const html = renderToStaticMarkup(createElement(m.WaterGame, { level }))
    assert.equal(html.match(/aria-label="صف/g).length, level === 1 ? 9 : level === 7 ? 16 : 25)
  }
  for (const seed of m.seeds) {
    const html = renderToStaticMarkup(createElement(m.Practice, { seed, garden, today }))
    assert(html.includes(seed.recall))
    assert(!html.includes(seed.idea))
  }
  const html = renderToStaticMarkup(createElement(m.Shop, { garden }))
  for (const item of m.catalog) {
    assert(m.art(item.id))
    assert(html.includes(item.name))
  }
})
