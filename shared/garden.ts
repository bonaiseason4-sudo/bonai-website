import { afterReview, seeds, type Schedule } from './seeds.ts'
import { solved } from './water.ts'

export const slots = { friend: 'صديق', plant: 'نبات', decor: 'زينة' }
export type Slot = keyof typeof slots
export const slotKeys = Object.keys(slots) as Slot[]
export interface Item { id: string; slot: Slot; name: string; price: number }
export const catalog: Item[] = [
  { id: 'bunny', slot: 'friend', name: 'أرنوب', price: 0 },
  { id: 'tulips', slot: 'plant', name: 'ورد التوليب', price: 10 },
  { id: 'lantern', slot: 'decor', name: 'فانوس هلال', price: 15 },
  { id: 'mushrooms', slot: 'plant', name: 'فطر ملوّن', price: 20 },
  { id: 'kitten', slot: 'friend', name: 'قِطّ مشمش', price: 25 },
  { id: 'sunflower', slot: 'plant', name: 'دوّار الشمس', price: 30 },
  { id: 'turtle', slot: 'friend', name: 'سلحفاة لوزة', price: 35 },
  { id: 'bird', slot: 'decor', name: 'بيت العصفور', price: 40 },
  { id: 'fountain', slot: 'decor', name: 'نافورة النيل', price: 50 },
]
export const rewards = { welcome: 15, water: 5, seed: 10 }
export interface Garden {
  balance: number
  owned: string[]
  placed: Partial<Record<Slot, string>>
  completed: number
  watered: string | null
  studied: string | null
  reviews: Schedule
}
export function newGarden(): Garden {
  return { balance: rewards.welcome, owned: ['bunny'], placed: { friend: 'bunny' }, completed: 0, watered: null, studied: null, reviews: {} }
}
export type Action =
  | { type: 'open' }
  | { type: 'seed'; id: string; variant: number; choice: number; corrected: boolean }
  | { type: 'water'; level: number; tiles: number[] }
  | { type: 'buy'; id: string; price: number }
  | { type: 'place' | 'store'; id: string }
export interface GardenResult {
  garden: Garden
  today: string
  earned: number
}
export class GardenError extends Error {}
export function gardenDay(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' }).format(date)
}

// Only trusted callers supply the day. Never accept a client state.
export function changeGarden(garden: Garden, action: Action, today: string): GardenResult {
  const next = { ...garden, placed: { ...garden.placed } }
  let earned = 0
  if (action?.type === 'open') return { garden, today, earned }
  if (action?.type === 'seed') {
    const seed = seeds.find(entry => entry.id === action.id)
    if (!seed || typeof action.corrected !== 'boolean') throw new GardenError('INVALID_SEED')
    const previous = garden.reviews[seed.id]
    if (action.variant !== (previous?.variant ?? 0)) throw new GardenError('REOPEN')
    if (seed.scenes[action.variant].answer !== action.choice) throw new GardenError('TRY_AGAIN')
    // Early practice never pushes a scheduled review back or mints extra coins.
    if (!previous || previous.due <= today) {
      next.reviews = { ...garden.reviews, [seed.id]: afterReview(previous, today, action.corrected) }
      if (garden.studied !== today) {
        earned = rewards.seed
        next.studied = today
      }
    }
  } else if (action?.type === 'water') {
    if (action.level > garden.completed + 1 || !solved(action.level, action.tiles)) throw new GardenError('INVALID_SOLUTION')
    next.completed = Math.max(garden.completed, action.level)
    if (garden.watered !== today) {
      earned = rewards.water
      next.watered = today
    }
  } else {
    const item = catalog.find(entry => entry.id === action?.id)
    if (!item) throw new GardenError('UNKNOWN_ITEM')
    const owned = garden.owned.includes(item.id)
    if (action.type === 'buy') {
      if (owned) throw new GardenError('ALREADY_OWNED')
      if (action.price !== item.price) throw new GardenError('PRICE_CHANGED')
      if (garden.balance < item.price) throw new GardenError('LOW_BALANCE')
      next.balance -= item.price
      next.owned = [...garden.owned, item.id]
    } else if (!owned || (action.type !== 'place' && action.type !== 'store')) {
      throw new GardenError('INVALID_ACTION')
    }
    if (action.type === 'store') {
      if (next.placed[item.slot] === item.id) delete next.placed[item.slot]
    } else next.placed[item.slot] = item.id
  }
  next.balance += earned
  return { garden: next, today, earned }
}
