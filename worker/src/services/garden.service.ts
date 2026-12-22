import { changeGarden, gardenDay, GardenError, type Action } from '../../../shared/garden.ts'
import type { GardenStore } from '../models/garden.model.ts'

export async function gardenAction(store: GardenStore, userId: string, action: Action, now = new Date()) {
  const today = gardenDay(now)
  let current = await store.read(userId)
  if (!current && action?.type === 'open') {
    await store.create(userId)
    current = await store.read(userId)
  }
  if (!current) throw new GardenError('REOPEN')
  for (let attempt = 0; attempt < 3; attempt++) {
    const { garden, revision } = current
    const result = changeGarden(garden, action, today)
    const delta = result.garden.balance - garden.balance
    if (JSON.stringify(garden) === JSON.stringify(result.garden)) return result
    const reason = action.type
    const reference = action.type === 'buy' ? action.id : today
    if (await store.save(userId, revision, result.garden, delta, reason, reference)) return result
    const fresh = await store.read(userId)
    if (!fresh) break
    current = fresh
  }
  throw new GardenError('REOPEN')
}
