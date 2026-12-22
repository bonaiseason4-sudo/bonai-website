// The source is north of cell 0. A valid pipe must leave the final cell to the south.
// Bits follow a clockwise turn. Both the Worker and UI recreate the same board.
export const N = 1, E = 2, S = 4, W = 8
export const LEVELS = 30
export function rotate(mask: number) { return ((mask << 1) & 15) | (mask >> 3) }

export interface Board {
  size: number
  start: number[]
  path: number[]
  solution: number[]
}

export function waterBoard(level: number): Board {
  if (!Number.isInteger(level) || level < 1 || level > LEVELS) throw new RangeError('Invalid level')
  const size = level <= 6 ? 3 : level <= 18 ? 4 : 5
  let seed = level * 7919
  function random(n: number) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return Math.floor(seed / 4294967296 * n)
  }
  // A simple path always exists. Prefer a longer walk on later boards.
  const last = size * size - 1
  const path = [0]
  function visit(cell: number): boolean {
    if (cell === last) return path.length >= 2 * size - 1 + (level > 10 ? 2 : 0)
    const next = [cell - size, cell + size]
    if (cell % size) next.push(cell - 1)
    if (cell % size !== size - 1) next.push(cell + 1)
    while (next.length) {
      const [target] = next.splice(random(next.length), 1)
      if (target < 0 || target > last || path.includes(target)) continue
      path.push(target)
      if (visit(target)) return true
      path.pop()
    }
    return false
  }
  visit(0)
  const side = (delta: number) => delta === size ? S : delta === -size ? N : delta === 1 ? E : W
  const solution = Array.from({ length: last + 1 }, () => [N|E, N|S, E|S, S|W, W|N, E|W][random(6)])
  path.forEach((cell, i) => {
    solution[cell] = (i ? side(path[i - 1] - cell) : N) | (cell === last ? S : side(path[i + 1] - cell))
  })
  const start = solution.slice()
  // Start with just one missing connection, then add more rotations.
  const candidates = path.slice(1)
  const count = Math.min(candidates.length, 1 + Math.floor(level / 2))
  for (let i = 0; i < count; i++) {
    const [cell] = candidates.splice(random(candidates.length), 1)
    const turns = level === 1 ? 3 : random(2) ? 1 : 3
    for (let j = 0; j < turns; j++) start[cell] = rotate(start[cell])
  }
  if (flow(start, size).won) start[0] = rotate(solution[0]) & N ? rotate(rotate(solution[0])) : rotate(solution[0])
  return { size, start, solution, path }
}

export function flow(tiles: number[], size: number) {
  const wet = new Set<number>()
  let cell = 0, entry = N
  while (cell >= 0 && cell < tiles.length && !wet.has(cell) && (tiles[cell] & entry)) {
    wet.add(cell)
    const exit = tiles[cell] ^ entry
    if (cell === tiles.length - 1 && exit === S) return { wet, won: true }
    if (exit === E && cell % size === size - 1 || exit === W && cell % size === 0) break
    cell += exit === E ? 1 : exit === W ? -1 : exit === S ? size : -size
    entry = rotate(rotate(exit))
  }
  return { wet, won: false }
}

export function solved(level: number, tiles: unknown): boolean {
  if (!Number.isInteger(level) || level < 1 || level > LEVELS || !Array.isArray(tiles)) return false
  const { size, start } = waterBoard(level)
  return tiles.length === start.length && start.every((mask, i) =>
    [mask, rotate(mask), rotate(rotate(mask)), rotate(rotate(rotate(mask)))].includes(tiles[i])
  ) && flow(tiles, size).won
}
