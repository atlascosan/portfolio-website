export type MineStatus = 'ready' | 'playing' | 'won' | 'lost'

export interface MineCell {
  mine: boolean
  adjacent: number
  revealed: boolean
  flagged: boolean
}

export interface MineGame {
  rows: number
  columns: number
  mineCount: number
  cells: MineCell[]
  status: MineStatus
  detonatedIndex: number | null
}

export type RandomSource = () => number

export function createGame(rows = 9, columns = 9, mineCount = 10): MineGame {
  const safeRows = Math.max(2, Math.floor(rows))
  const safeColumns = Math.max(2, Math.floor(columns))
  return {
    rows: safeRows,
    columns: safeColumns,
    mineCount: Math.min(Math.max(1, Math.floor(mineCount)), safeRows * safeColumns - 1),
    cells: Array.from({ length: safeRows * safeColumns }, () => ({
      mine: false,
      adjacent: 0,
      revealed: false,
      flagged: false,
    })),
    status: 'ready',
    detonatedIndex: null,
  }
}

export function neighbors(index: number, rows: number, columns: number): number[] {
  const row = Math.floor(index / columns)
  const column = index % columns
  const result: number[] = []
  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let columnOffset = -1; columnOffset <= 1; columnOffset += 1) {
      if (rowOffset === 0 && columnOffset === 0) continue
      const nextRow = row + rowOffset
      const nextColumn = column + columnOffset
      if (nextRow >= 0 && nextRow < rows && nextColumn >= 0 && nextColumn < columns) {
        result.push(nextRow * columns + nextColumn)
      }
    }
  }
  return result
}

/** Mines are generated only after the first reveal, preserving any pre-game flags. */
export function placeMines(game: MineGame, safeIndex: number, random: RandomSource = Math.random): MineGame {
  const cells = game.cells.map((cell) => ({ ...cell }))
  let protectedIndices = new Set([safeIndex, ...neighbors(safeIndex, game.rows, game.columns)])
  // Very dense custom boards cannot protect the full neighboring area.
  if (cells.length - protectedIndices.size < game.mineCount) protectedIndices = new Set([safeIndex])
  const candidates = cells.map((_, index) => index).filter((index) => !protectedIndices.has(index))
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const sample = Math.min(0.999999999, Math.max(0, random()))
    const j = Math.floor(sample * (i + 1))
    ;[candidates[i], candidates[j]] = [candidates[j], candidates[i]]
  }
  for (const index of candidates.slice(0, game.mineCount)) cells[index].mine = true
  cells.forEach((cell, index) => {
    cell.adjacent = neighbors(index, game.rows, game.columns).filter((neighbor) => cells[neighbor].mine).length
  })
  return { ...game, cells, status: 'playing' }
}

export function toggleFlag(game: MineGame, index: number): MineGame {
  if (game.status === 'won' || game.status === 'lost' || !game.cells[index] || game.cells[index].revealed) return game
  const cells = game.cells.slice()
  cells[index] = { ...cells[index], flagged: !cells[index].flagged }
  return { ...game, cells }
}

export function revealCell(game: MineGame, index: number, random: RandomSource = Math.random): MineGame {
  if (game.status === 'won' || game.status === 'lost' || !game.cells[index]) return game
  if (game.cells[index].flagged || game.cells[index].revealed) return game
  const started = game.status === 'ready' ? placeMines(game, index, random) : game
  const cells = started.cells.map((cell) => ({ ...cell }))
  if (cells[index].mine) {
    cells[index].revealed = true
    return { ...started, cells, status: 'lost', detonatedIndex: index }
  }
  const pending = [index]
  while (pending.length > 0) {
    const current = pending.pop()!
    const cell = cells[current]
    if (cell.revealed || cell.flagged || cell.mine) continue
    cell.revealed = true
    if (cell.adjacent === 0) pending.push(...neighbors(current, game.rows, game.columns))
  }
  const won = cells.every((cell) => cell.mine || cell.revealed)
  if (won) cells.forEach((cell) => { if (cell.mine) cell.flagged = true })
  return { ...started, cells, status: won ? 'won' : 'playing' }
}

/** Reveal a numbered cell's remaining neighbors when the right number are flagged. */
export function chordCell(game: MineGame, index: number): MineGame {
  if (game.status !== 'playing') return game
  const cell = game.cells[index]
  if (!cell?.revealed || cell.adjacent === 0) return game
  const adjacentIndices = neighbors(index, game.rows, game.columns)
  const flagCount = adjacentIndices.filter((neighbor) => game.cells[neighbor].flagged).length
  if (flagCount !== cell.adjacent) return game
  let next = game
  for (const neighbor of adjacentIndices) {
    next = revealCell(next, neighbor)
    if (next.status === 'lost' || next.status === 'won') break
  }
  return next
}

export function remainingMines(game: MineGame): number {
  return game.mineCount - game.cells.filter((cell) => cell.flagged).length
}
