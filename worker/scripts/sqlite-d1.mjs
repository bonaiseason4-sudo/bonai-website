import { DatabaseSync } from 'node:sqlite'

// A real SQLite engine with D1's statement/batch interface. These tests exercise
// migrations, foreign keys, conditional writes and rollback without remote data.
export class SQLiteD1 {
  constructor() { this.sqlite = new DatabaseSync(':memory:'); this.sqlite.exec('PRAGMA foreign_keys=ON') }
  prepare(sql) { return new Statement(this, sql, []) }
  async batch(statements) {
    this.sqlite.exec('BEGIN')
    try { const results = statements.map(statement => statement.execute()); this.sqlite.exec('COMMIT'); return results }
    catch (error) { this.sqlite.exec('ROLLBACK'); throw error }
  }
}
class Statement {
  constructor(db, sql, values) { this.db = db; this.sql = sql; this.values = values }
  bind(...values) { return new Statement(this.db, this.sql, values) }
  execute() {
    const results = this.db.sqlite.prepare(this.sql).all(...this.values)
    return { results, success: true, meta: { changes: this.db.sqlite.prepare('SELECT changes() AS n').get().n } }
  }
  async all() { return this.execute() }
  async first() { return this.execute().results[0] ?? null }
  async run() { return this.execute() }
}
