import { useSyncExternalStore } from 'react'

interface InstallPrompt extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const standalone = window.matchMedia('(display-mode: standalone)')
let installed = standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone
let prompt: InstallPrompt | null = null
const listeners = new Set<() => void>()
function notify() { listeners.forEach((listener) => listener()) }

// Capture early, even if the child is on a different page when the event fires.
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  prompt = event as InstallPrompt
  notify()
})
window.addEventListener('appinstalled', () => {
  installed = true
  prompt = null
  notify()
})
standalone.addEventListener('change', () => {
  installed = standalone.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone
  notify()
})

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function snapshot() { return installed ? 'installed' : prompt ? 'ready' : 'manual' }

export function usePwaInstall() {
  const status = useSyncExternalStore(subscribe, snapshot)
  async function install() {
    const current = prompt
    if (!current) return
    prompt = null // A browser prompt can only be used once.
    notify()
    await current.prompt()
    await current.userChoice
  }
  return { status, install }
}
