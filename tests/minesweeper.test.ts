import { describe, expect, it } from 'vitest'
import { chordCell, createGame, neighbors, placeMines, remainingMines, revealCell, toggleFlag } from '../src/lib/minesweeper'
import type { MineGame } from '../src/lib/minesweeper'

const seededRandom = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0
  return seed / 4294967296
}

function fixedBoard(rows: number, columns: number, mines: number[]): MineGame {
  const game = createGame(rows, columns, mines.length)
  game.cells.forEach((cell, index) => {
    cell.mine = mines.includes(index)
    cell.adjacent = neighbors(index, rows, columns).filter((neighbor) => mines.includes(neighbor)).length
  })
  game.status = 'playing'
  return game
}

describe('Minesweeper', () => {
  it('keeps the first reveal and its neighboring area safe and places exactly ten mines', () => {
    const game = revealCell(createGame(), 40, seededRandom(42))
    expect(game.cells.filter((cell) => cell.mine)).toHaveLength(10)
    for (const index of [40, ...neighbors(40, 9, 9)]) expect(game.cells[index].mine).toBe(false)
    expect(game.cells[40].revealed).toBe(true)
    expect(game.cells[40].adjacent).toBe(0)
  })

  it('generates deterministic boards from the supplied random source', () => {
    expect(placeMines(createGame(), 0, seededRandom(9))).toEqual(placeMines(createGame(), 0, seededRandom(9)))
  })

  it('does not reveal flags or start the game when a flagged cell is selected', () => {
    const flagged = toggleFlag(createGame(), 0)
    expect(remainingMines(flagged)).toBe(9)
    expect(revealCell(flagged, 0)).toBe(flagged)
    expect(flagged.status).toBe('ready')
    const started = revealCell(flagged, 40, seededRandom(1))
    expect(started.cells[0].flagged).toBe(true)
  })

  it('flood reveals empty areas and their numbered perimeter', () => {
    const game = fixedBoard(4, 4, [0])
    const next = revealCell(game, 15)
    expect(next.cells[0].revealed).toBe(false)
    expect(next.cells.slice(1).every((cell) => cell.revealed)).toBe(true)
    expect(next.status).toBe('won')
    expect(next.cells[0].flagged).toBe(true)
    expect(game.cells[15].revealed).toBe(false)
  })

  it('loses on a mine and ignores subsequent reveals and flag changes', () => {
    const lost = revealCell(fixedBoard(3, 3, [0, 8]), 0)
    expect(lost.status).toBe('lost')
    expect(lost.detonatedIndex).toBe(0)
    expect(revealCell(lost, 4)).toBe(lost)
    expect(toggleFlag(lost, 4)).toBe(lost)
  })

  it('does not chord unless a revealed number has the corresponding flag count', () => {
    const game = revealCell(fixedBoard(3, 3, [0, 8]), 4)
    expect(chordCell(game, 4)).toBe(game)
    expect(chordCell(toggleFlag(game, 0), 4).cells[1].revealed).toBe(false)
  })

  it('chords flagged neighbors and wins without requiring every mine to be manually flagged', () => {
    let game = revealCell(fixedBoard(3, 3, [0, 8]), 4)
    game = toggleFlag(toggleFlag(game, 0), 8)
    const won = chordCell(game, 4)
    expect(won.status).toBe('won')
    expect(remainingMines(won)).toBe(0)
  })

  it('incorrect flag placement can cause a chording loss', () => {
    let game = revealCell(fixedBoard(3, 3, [0]), 4)
    game = toggleFlag(game, 1)
    expect(chordCell(game, 4).status).toBe('lost')
  })

  it('keeps first-click safety even when a dense board cannot spare neighboring cells', () => {
    const game = revealCell(createGame(2, 2, 3), 0, seededRandom(1))
    expect(game.cells[0].mine).toBe(false)
    expect(game.cells.filter((cell) => cell.mine)).toHaveLength(3)
    expect(game.status).toBe('won')
  })

  it('does not wrap neighboring cells around a board edge', () => {
    expect(neighbors(0, 9, 9)).toEqual([1, 9, 10])
    expect(neighbors(8, 9, 9)).toEqual([7, 16, 17])
  })
})
