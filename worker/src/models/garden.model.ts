import { newGarden, type Garden } from '../../../shared/garden.ts'

interface Snapshot { snapshot: string; revision: number }

export class GardenStore {
  private db: D1Database
  constructor(db: D1Database) { this.db = db }

  async read(userId: string) {
    const row = await this.db.prepare('SELECT snapshot, revision FROM gardens WHERE user_id=?').bind(userId).first<Snapshot>()
    return row && { garden: JSON.parse(row.snapshot) as Garden, revision: row.revision }
  }

  async create(userId: string) {
    const initial = newGarden()
    await this.db.batch([
      this.db.prepare('INSERT OR IGNORE INTO gardens(user_id,snapshot) VALUES(?,?)').bind(userId, JSON.stringify(initial)),
      this.db.prepare("INSERT OR IGNORE INTO garden_coins(user_id, revision, reason, reference, amount) VALUES(?,0,'welcome','start',?)")
        .bind(userId, initial.balance),
    ])
  }

  async save(userId: string, revision: number, next: Garden, delta: number, reason: string, reference: string) {
    // D1 batches are atomic. Guard BOTH statements with the same pre-write revision.
    // A stale request writes neither row. A uniqueness failure rolls everything back.
    const statements = []
    if (delta) {
      statements.push(this.db.prepare(`INSERT INTO garden_coins(user_id,revision,reason,reference,amount)
        SELECT user_id,revision+1,?,?,? FROM gardens WHERE user_id=? AND revision=?`)
        .bind(reason, reference, delta, userId, revision))
    }
    statements.push(this.db.prepare('UPDATE gardens SET snapshot=?,revision=revision+1 WHERE user_id=? AND revision=?')
      .bind(JSON.stringify(next), userId, revision))
    const results = await this.db.batch(statements)
    return results.at(-1)?.meta.changes === 1
  }
}
