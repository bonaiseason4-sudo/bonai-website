import { catalog, changeGarden, gardenDay, newGarden, slotKeys, type Action, type Garden, type GardenResult } from '../../shared/garden.ts'
import { LEVELS } from '../../shared/water.ts'
import { seeds, intervals } from '../../shared/seeds.ts'
import { apiRequest, getToken } from '../lib/api'

export type Submit = (action: Action) => Promise<GardenResult | undefined>
const images = import.meta.glob<string>('./art/*.webp', { eager: true, query: '?url', import: 'default' })
export const art = (id: string) => images[`./art/${id}.webp`]
const key = 'bunay.garden.guest.v1'

function readGuest(): Garden {
  const raw = localStorage.getItem(key)
  if (!raw) return newGarden()
  const g: Garden = JSON.parse(raw)
  if (!Number.isSafeInteger(g.balance) || g.balance < 0 || !Number.isInteger(g.completed)
    || g.completed < 0 || g.completed > LEVELS || !Array.isArray(g.owned)
    || !g.owned.every(id => catalog.some(item => item.id === id))
    || !g.placed || !slotKeys.every(slot => !g.placed[slot] || g.owned.includes(g.placed[slot]!))
    || !g.reviews || !seeds.every(({ id }) => {
      const r = g.reviews[id]
      return !r || (typeof r.due === 'string' && [0, 1].includes(r.variant) && intervals[r.step])
    })) throw Error('Invalid guest data')
  return g
}

export function gardenClient(signedIn: boolean) {
  const token = getToken()
  let temporary: Garden | undefined
  return {
    get temporary() { return !!temporary },
    async send(action: Action, signal?: AbortSignal): Promise<GardenResult> {
      if (signedIn) {
        if (!token || token !== getToken()) throw Error('Account changed')
        return apiRequest('/api/garden', { method: 'POST', body: action, sessionToken: token, signal })
      }
      let current = temporary
      if (!current) {
        try { current = readGuest() } catch { current = temporary = newGarden() }
      }
      const result = changeGarden(current, action, gardenDay())
      if (action.type !== 'open') {
        try {
          if (temporary) temporary = result.garden
          else localStorage.setItem(key, JSON.stringify(result.garden))
        } catch { temporary = result.garden }
      }
      return result
    },
  }
}
