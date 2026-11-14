import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { applyMove, parseUci, squareToXY, tokensFromBoard, xyToSquare, type Token } from '../src/lib/chessPieces';
import { chooseCasualMove } from '../src/lib/stockfish';
import { PERSONAS, pickLine } from '../src/data/chess';

function replay(moves: string[]) {
  const game = new Chess();
  let tokens = tokensFromBoard(game.board());
  for (const san of moves) tokens = applyMove(tokens, game.move(san));
  return { game, tokens };
}

/** The tracked pieces must always agree with chess.js's own board. */
function agrees(game: Chess, tokens: Token[]) {
  const describe = (list: Token[]) => list.map(t => `${t.square}${t.color}${t.type}`).sort().join();
  return describe(tokens) === describe(tokensFromBoard(game.board()));
}

describe('piece identity', () => {
  it('follows captures, castling, en passant and promotion', () => {
    const kingside = replay(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O', 'd6', 'd4', 'exd4']);
    expect(agrees(kingside.game, kingside.tokens)).toBe(true);
    const enPassant = replay(['e4', 'a6', 'e5', 'd5', 'exd6']);
    expect(agrees(enPassant.game, enPassant.tokens)).toBe(true);
    const queenside = replay(['d4', 'd5', 'Nc3', 'Nc6', 'Bf4', 'Bf5', 'Qd2', 'Qd7', 'O-O-O', 'O-O-O']);
    expect(agrees(queenside.game, queenside.tokens)).toBe(true);
    const promotion = replay(['h4', 'g5', 'hxg5', 'h6', 'gxh6', 'Nf6', 'h7', 'Ng8', 'hxg8=Q']);
    expect(agrees(promotion.game, promotion.tokens)).toBe(true);
  });

  it('keeps the id of the piece that moved', () => {
    const game = new Chess();
    const before = tokensFromBoard(game.board());
    const knight = before.find(t => t.square === 'g1')!;
    const after = applyMove(before, game.move('Nf3'));
    expect(after.find(t => t.id === knight.id)!.square).toBe('f3');
  });

  it('maps squares to the screen both ways round', () => {
    expect(squareToXY('a1', false)).toEqual({ col: 0, row: 7 });
    expect(squareToXY('a1', true)).toEqual({ col: 7, row: 0 });
    for (const square of ['a1', 'e4', 'h8', 'c6']) {
      for (const flipped of [false, true]) {
        const { col, row } = squareToXY(square, flipped);
        expect(xyToSquare(col, row, flipped)).toBe(square);
      }
    }
    expect(parseUci('e7e8q')).toEqual({ from: 'e7', to: 'e8', promotion: 'q' });
    expect(parseUci('nonsense')).toBeNull();
  });
});

describe('opponents', () => {
  const result = { best: 'e2e4', candidates: ['e2e4', 'd2d4', 'g1f3'].map(move => ({ move, score: 0, mate: false })) };
  const legal = ['e2e4', 'd2d4', 'g1f3', 'a2a3'];

  it('plays the best move, a lesser candidate or a random legal move, as configured', () => {
    expect(chooseCasualMove(result, legal, { bestChance: 1, randomChance: 0 }, () => 0.5)).toBe('e2e4');
    const rolls = [0.9, 0.9, 0.99];
    expect(['d2d4', 'g1f3']).toContain(chooseCasualMove(result, legal, { bestChance: 0.4, randomChance: 0.1 }, () => rolls.shift()!));
    expect(chooseCasualMove(result, legal, { bestChance: 0.4, randomChance: 1 }, () => 0.99)).toBe('a2a3');
  });

  it('never plays a candidate that is not legal', () => {
    expect(chooseCasualMove({ best: 'e2e4', candidates: [{ move: 'z9z9', score: 0, mate: false }] }, legal, { bestChance: 0, randomChance: 0 })).toBe('e2e4');
  });

  it('offers 1000, 1500 and 2000 Elo versions of Atlas, each with something to say', () => {
    expect(PERSONAS.map(p => [p.age, p.elo])).toEqual([[12, 1000], [15, 1500], [22, 2000]]);
    for (const persona of PERSONAS) for (const lines of Object.values(persona.lines)) expect(lines.length).toBeGreaterThan(0);
    expect(PERSONAS[0].lines.start).toContain(pickLine(PERSONAS[0], 'start', () => 0));
  });
});
