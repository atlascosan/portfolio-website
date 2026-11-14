import { describe, expect, it } from 'vitest';
import {
  canAutoComplete, canPlaceOnFoundation, canPlaceOnTableau, deal, drawFromStock, isWon, move, nextFoundationMove,
  SCORE, smartTarget, type Card, type Game,
} from '../src/lib/solitaire';

const card = (suit: number, rank: number, up = true): Card => ({ id: suit * 13 + rank - 1, suit: suit as Card['suit'], rank, up });
const empty = (): Game => ({ stock: [], waste: [], foundations: [[], [], [], []], tableau: [[], [], [], [], [], [], []], draw: 1, score: 0, moves: 0, passes: 0 });

describe('dealing', () => {
  it('deals 28 cards to the table, the rest to the stock, one face up per column', () => {
    const game = deal(42);
    expect(game.tableau.map(pile => pile.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(game.stock).toHaveLength(24);
    for (const pile of game.tableau) expect(pile.map(c => c.up)).toEqual(pile.map((_, i) => i === pile.length - 1));
    const ids = [...game.stock, ...game.tableau.flat()].map(c => c.id).sort((a, b) => a - b);
    expect(ids).toEqual([...Array(52).keys()]);
  });

  it('is reproducible from its seed and differs between seeds', () => {
    expect(deal(7)).toEqual(deal(7));
    expect(deal(7).stock.map(c => c.id)).not.toEqual(deal(8).stock.map(c => c.id));
  });
});

describe('placing cards', () => {
  it('builds tableau piles down in alternating colours, with kings on empty piles', () => {
    expect(canPlaceOnTableau(card(1, 12), [card(0, 13)])).toBe(true);
    expect(canPlaceOnTableau(card(3, 12), [card(0, 13)])).toBe(false);
    expect(canPlaceOnTableau(card(1, 11), [card(0, 13)])).toBe(false);
    expect(canPlaceOnTableau(card(1, 13), [])).toBe(true);
    expect(canPlaceOnTableau(card(1, 12), [])).toBe(false);
    expect(canPlaceOnTableau(card(1, 12), [card(0, 13, false)])).toBe(false);
  });

  it('builds foundations up by suit from the ace', () => {
    expect(canPlaceOnFoundation(card(2, 1), [])).toBe(true);
    expect(canPlaceOnFoundation(card(2, 2), [card(2, 1)])).toBe(true);
    expect(canPlaceOnFoundation(card(1, 2), [card(2, 1)])).toBe(false);
    expect(canPlaceOnFoundation(card(2, 3), [card(2, 1)])).toBe(false);
  });
});

describe('moves and scoring', () => {
  it('moves a run, turns over the uncovered card and scores it', () => {
    const game = empty();
    game.tableau[0] = [card(3, 4, false), card(1, 9), card(0, 8)];
    game.tableau[1] = [card(0, 10)];
    const next = move(game, { kind: 'tableau', index: 0 }, 1, { kind: 'tableau', index: 1 })!;
    expect(next.tableau[1].map(c => c.rank)).toEqual([10, 9, 8]);
    expect(next.tableau[0]).toEqual([card(3, 4, true)]);
    expect(next.score).toBe(SCORE.turnOver);
    expect(game.tableau[0]).toHaveLength(3); // the original state is untouched
  });

  it('rejects illegal moves and runs going to a foundation', () => {
    const game = empty();
    game.tableau[0] = [card(1, 2), card(0, 1)];
    expect(move(game, { kind: 'tableau', index: 0 }, 0, { kind: 'foundation', index: 0 })).toBeNull();
    expect(move(game, { kind: 'tableau', index: 0 }, 1, { kind: 'tableau', index: 0 })).toBeNull();
    expect(move(game, { kind: 'tableau', index: 0 }, 1, { kind: 'foundation', index: 2 })!.score).toBe(SCORE.toFoundation);
  });

  it('only lets the top card leave the waste', () => {
    const game = empty();
    game.waste = [card(0, 13), card(1, 13)];
    expect(move(game, { kind: 'waste' }, 0, { kind: 'tableau', index: 0 })).toBeNull();
    expect(move(game, { kind: 'waste' }, 1, { kind: 'tableau', index: 0 })!.score).toBe(SCORE.wasteToTableau);
  });

  it('draws one or three cards and recycles the waste with a penalty', () => {
    let game: Game = { ...deal(1), score: 150 };
    game = drawFromStock(game)!;
    expect(game.waste).toHaveLength(1);
    expect(game.waste[0].up).toBe(true);
    for (let i = 0; i < 23; i += 1) game = drawFromStock(game)!;
    expect(game.stock).toHaveLength(0);
    game = drawFromStock(game)!;
    expect(game.stock).toHaveLength(24);
    expect(game.stock.every(c => !c.up)).toBe(true);
    expect(game.score).toBe(50);
    expect(drawFromStock(empty())).toBeNull();
    expect(drawFromStock(deal(1, 3))!.waste).toHaveLength(3);
  });
});

describe('helpers', () => {
  it('sends a clicked card to a foundation before the tableau', () => {
    const game = empty();
    game.tableau[0] = [card(0, 1)];
    game.tableau[1] = [card(1, 2)];
    expect(smartTarget(game, { kind: 'tableau', index: 0 }, 0)).toEqual({ kind: 'foundation', index: 0 });
  });

  it('does not shuffle a king between empty columns', () => {
    const game = empty();
    game.tableau[0] = [card(0, 13)];
    expect(smartTarget(game, { kind: 'tableau', index: 0 }, 0)).toBeNull();
  });

  it('finishes a solved game by itself, lowest cards first', () => {
    const game = empty();
    for (let suit = 0; suit < 4; suit += 1) game.tableau[suit] = [2, 1].map(rank => card(suit, rank));
    let state: Game = game;
    expect(canAutoComplete(state)).toBe(true);
    for (let steps = 0; steps < 20 && !isWon(state); steps += 1) {
      const step = nextFoundationMove(state);
      if (!step) break;
      state = move(state, step.from, step.index, step.to)!;
    }
    expect(state.foundations.every(pile => pile.length === 2)).toBe(true);
  });
});
