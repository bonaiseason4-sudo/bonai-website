import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'

function installHarness({ standalone = false, ios = false } = {}) {
  const window = new EventTarget()
  const media = Object.assign(new EventTarget(), { matches: standalone })
  window.matchMedia = () => media
  const module = { exports: {} }
  const source = ts.transpileModule(readFileSync('src/hooks/usePwaInstall.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vm.runInNewContext(source, {
    window, navigator: { standalone: ios }, module, exports: module.exports,
    require: () => ({ useSyncExternalStore: (_subscribe, snapshot) => snapshot() }),
  })
  return { window, media, hook: module.exports.usePwaInstall }
}

test('captures an install event before mounting and consumes each prompt once', async () => {
  const { window, hook } = installHarness()
  assert.equal(hook().status, 'manual')
  let calls = 0
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
    prompt: async () => { calls++ }, userChoice: Promise.resolve({ outcome: 'accepted' }),
  })
  window.dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
  assert.equal(hook().status, 'ready')
  await hook().install()
  await hook().install()
  assert.equal(calls, 1)
  window.dispatchEvent(new Event('appinstalled'))
  assert.equal(hook().status, 'installed')
})

test('dismissed and failed prompts leave manual help available', async () => {
  for (const fails of [false, true]) {
    const { window, hook } = installHarness()
    window.dispatchEvent(Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => { if (fails) throw Error('unavailable') },
      userChoice: Promise.resolve({ outcome: 'dismissed' }),
    }))
    if (fails) await assert.rejects(hook().install())
    else await hook().install()
    assert.equal(hook().status, 'manual')
  }
})

test('hides install UI for standalone, iOS and display-mode changes', () => {
  assert.equal(installHarness({ standalone: true }).hook().status, 'installed')
  assert.equal(installHarness({ ios: true }).hook().status, 'installed')
  const { hook, media } = installHarness()
  media.matches = true
  media.dispatchEvent(new Event('change'))
  assert.equal(hook().status, 'installed')
})

test('app and garden assets are precached, API navigations excluded, worker activates automatically', () => {
  let entries, navigation
  let skipped = false, claimed = false
  const workbox = {
    clientsClaim() { claimed = true },
    precacheAndRoute: (value) => { entries = value },
    cleanupOutdatedCaches() {},
    registerRoute: (value) => { navigation = value },
    createHandlerBoundToURL: (url) => url,
    NavigationRoute: class { constructor(handler, options) { Object.assign(this, { handler, ...options }) } },
  }
  vm.runInNewContext(readFileSync('dist/sw.js', 'utf8'), {
    self: { define: true, addEventListener() {}, skipWaiting: () => { skipped = true } },
    define: (_imports, factory) => factory(workbox),
  })
  assert.equal(skipped, true)
  assert.equal(claimed, true)
  for (const asset of ['orchard', 'bunny', 'fountain']) {
    assert(entries.some(({ url }) => url.startsWith(`assets/${asset}-`) && url.endsWith('.webp')), asset)
  }
  assert.equal(navigation.handler, '/index.html')
  assert.ok(navigation.denylist.some((regex) => regex.test('/api/auth/me')))
  assert.ok(!navigation.denylist.some((regex) => regex.test('/playlist/example')))
  assert.ok(entries.some(({ url }) => url === 'index.html'))
  assert.equal(new Set(entries.map(({ url }) => url)).size, entries.length)
  for (const { url } of entries) {
    assert.ok(existsSync(`dist/${url}`), url)
    assert.ok(!url.includes('/api/'))
    assert.ok(!/^https?:/.test(url))
  }
  const manifest = JSON.parse(readFileSync('dist/manifest.webmanifest', 'utf8'))
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.dir, 'rtl')
  assert.equal(manifest.id, '/')
  for (const icon of manifest.icons) {
    const bytes = readFileSync(`dist${icon.src}`)
    assert.equal(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.sizes)
  }
  assert.ok(manifest.icons.some(({ purpose }) => purpose === 'maskable'))
})
