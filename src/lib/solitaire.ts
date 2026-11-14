/**
 * Klondike solitaire rules, kept free of React and the DOM so every rule can
 * be tested directly. All functions are pure: they return a new state, or
 * `null` when a move is not allowed.
 */

export type Suit = 0 | 1 | 2 | 3; // spades, hearts, diamonds, clubs
export type Card = { id: number; suit: Suit; rank: number; up: boolean };

export type PileRef =
  | { kind: 'stock' }
  | { kind: 'waste' }
  | { kind: 'foundation'; index: number }
  | { kind: 'tableau'; index: number };

export type DrawMode = 1 | 3;

export type Game = {
  stock: Card[];
  waste: Card[];
  foundations: Card[][];
  tableau: Card[][];
  draw: DrawMode;
  score: number;
  moves: number;
  /** How many times the waste has been turned back into the stock. */
  passes: number;
};

export const SUIT_NAMES = ['spades', 'hearts', 'diamonds', 'clubs'] as const;
export const RANK_NAMES = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

/** Scoring follows the classic Windows "standard" rules. */
export const SCORE = {
  wasteToTableau: 5,
  toFoundation: 10,
  turnOver: 5,
  fromFoundation: -15,
  recycleDrawOne: -100,
  recycleDrawThree: -20,
} as const;

export function isRed(card: Card): boolean {
  return card.suit === 1 || card.suit === 2;
}

export function cardName(card: Card): string {
  const rank = { 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' }[card.rank] ?? String(card.rank);
  return `${rank} of ${SUIT_NAMES[card.suit]}`;
}

/** Small seeded generator (mulberry32) so a deal can be replayed and tested. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newDeck(): Card[] {
  const deck: Card[] = [];
  for (let suit = 0; suit < 4; suit += 1) {
    for (let rank = 1; rank <= 13; rank += 1) deck.push({ id: suit * 13 + rank - 1, suit: suit as Suit, rank, up: false });
  }
  return deck;
}

export function deal(seed: number, draw: DrawMode = 1): Game {
  const random = seededRandom(seed);
  const deck = newDeck();
  for (let i = deck.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tableau: Card[][] = [];
  let next = 0;
  for (let column = 0; column < 7; column += 1) {
    const pile = deck.slice(next, next + column + 1).map((card, index) => ({ ...card, up: index === column }));
    next += column + 1;
    tableau.push(pile);
  }
  return {
    stock: deck.slice(next),
    waste: [],
    foundations: [[], [], [], []],
    tableau,
    draw,
    score: 0,
    moves: 0,
    passes: 0,
  };
}

function top<T>(pile: T[]): T | undefined {
  return pile[pile.length - 1];
}

export function canPlaceOnTableau(card: Card, pile: Card[]): boolean {
  const target = top(pile);
  if (!target) return card.rank === 13;
  return target.up && isRed(target) !== isRed(card) && target.rank === card.rank + 1;
}

export function canPlaceOnFoundation(card: Card, pile: Card[]): boolean {
  const target = top(pile);
  if (!target) return card.rank === 1;
  return target.suit === card.suit && target.rank + 1 === card.rank;
}

export function pileAt(game: Game, ref: PileRef): Card[] {
  if (ref.kind === 'stock') return game.stock;
  if (ref.kind === 'waste') return game.waste;
  if (ref.kind === 'foundation') return game.foundations[ref.index];
  return game.tableau[ref.index];
}

/** The cards that would travel if the player picked up `index` in this pile. */
export function pickUp(game: Game, ref: PileRef, index: number): Card[] | null {
  const pile = pileAt(game, ref);
  const card = pile[index];
  if (!card || !card.up || ref.kind === 'stock') return null;
  // Only the top card leaves the waste or a foundation; a tableau run may travel whole.
  if (ref.kind !== 'tableau' && index !== pile.length - 1) return null;
  return pile.slice(index);
}

function clone(game: Game): Game {
  return {
    ...game,
    stock: [...game.stock],
    waste: [...game.waste],
    foundations: game.foundations.map(pile => [...pile]),
    tableau: game.tableau.map(pile => [...pile]),
  };
}

function setPile(game: Game, ref: PileRef, cards: Card[]) {
  if (ref.kind === 'stock') game.stock = cards;
  else if (ref.kind === 'waste') game.waste = cards;
  else if (ref.kind === 'foundation') game.foundations[ref.index] = cards;
  else game.tableau[ref.index] = cards;
}

/** Move the cards from `index` in `from` onto `to`. */
export function move(game: Game, from: PileRef, index: number, to: PileRef): Game | null {
  if (from.kind === to.kind && 'index' in from && 'index' in to && from.index === to.index) return null;
  if (to.kind === 'stock' || to.kind === 'waste') return null;
  const cards = pickUp(game, from, index);
  if (!cards) return null;
  const target = pileAt(game, to);
  if (to.kind === 'foundation' && (cards.length !== 1 || !canPlaceOnFoundation(cards[0], target))) return null;
  if (to.kind === 'tableau' && !canPlaceOnTableau(cards[0], target)) return null;

  const next = clone(game);
  const remaining = pileAt(next, from).slice(0, index);
  let score = next.score;
  if (to.kind === 'foundation') score += SCORE.toFoundation;
  else if (from.kind === 'waste') score += SCORE.wasteToTableau;
  if (from.kind === 'foundation') score += SCORE.fromFoundation;

  // Turning over the card a run uncovered is automatic and worth points.
  const uncovered = top(remaining);
  if (from.kind === 'tableau' && uncovered && !uncovered.up) {
    remaining[remaining.length - 1] = { ...uncovered, up: true };
    score += SCORE.turnOver;
  }
  setPile(next, from, remaining);
  setPile(next, to, [...pileAt(next, to), ...cards]);
  next.score = Math.max(0, score);
  next.moves += 1;
  return next;
}

/** Turn cards from the stock, or turn the waste back over when the stock is empty. */
export function drawFromStock(game: Game): Game | null {
  const next = clone(game);
  if (next.stock.length) {
    const count = Math.min(next.draw, next.stock.length);
    const drawn = next.stock.splice(next.stock.length - count, count).reverse().map(card => ({ ...card, up: true }));
    next.waste.push(...drawn);
    next.moves += 1;
    return next;
  }
  if (!next.waste.length) return null;
  next.stock = next.waste.reverse().map(card => ({ ...card, up: false }));
  next.waste = [];
  next.passes += 1;
  next.score = Math.max(0, next.score + (next.draw === 1 ? SCORE.recycleDrawOne : SCORE.recycleDrawThree));
  next.moves += 1;
  return next;
}

/** The best single destination for a card, for click-to-move: foundation first, then the tableau. */
export function smartTarget(game: Game, from: PileRef, index: number): PileRef | null {
  const cards = pickUp(game, from, index);
  if (!cards) return null;
  if (cards.length === 1 && from.kind !== 'foundation') {
    for (let f = 0; f < 4; f += 1) if (canPlaceOnFoundation(cards[0], game.foundations[f])) return { kind: 'foundation', index: f };
  }
  // Prefer a pile with cards over an empty one, so kings are not shuffled between gaps.
  const order = [...game.tableau.keys()].sort((a, b) => Number(game.tableau[a].length === 0) - Number(game.tableau[b].length === 0));
  for (const t of order) {
    if (from.kind === 'tableau' && from.index === t) continue;
    // Moving a king that already heads its pile to another empty pile achieves nothing.
    if (!game.tableau[t].length && from.kind === 'tableau' && index === 0) continue;
    if (canPlaceOnTableau(cards[0], game.tableau[t])) return { kind: 'tableau', index: t };
  }
  return null;
}

export function isWon(game: Game): boolean {
  return game.foundations.every(pile => pile.length === 13);
}

/** Every remaining card is visible, so the game can finish itself. */
export function canAutoComplete(game: Game): boolean {
  return !game.stock.length && !game.waste.length && game.tableau.every(pile => pile.every(card => card.up)) && !isWon(game);
}

/** One step of auto-completion: the lowest card that can go up to a foundation. */
export function nextFoundationMove(game: Game): { from: PileRef; index: number; to: PileRef } | null {
  let best: { from: PileRef; index: number; to: PileRef; rank: number } | null = null;
  const sources: PileRef[] = [{ kind: 'waste' }, ...game.tableau.map((_, index) => ({ kind: 'tableau' as const, index }))];
  for (const from of sources) {
    const pile = pileAt(game, from);
    const card = top(pile);
    if (!card || !card.up) continue;
    for (let f = 0; f < 4; f += 1) {
      if (canPlaceOnFoundation(card, game.foundations[f]) && (!best || card.rank < best.rank)) {
        best = { from, index: pile.length - 1, to: { kind: 'foundation', index: f }, rank: card.rank };
      }
    }
  }
  return best && { from: best.from, index: best.index, to: best.to };
}

export function samePile(a: PileRef, b: PileRef): boolean {
  return a.kind === b.kind && ('index' in a ? a.index : -1) === ('index' in b ? b.index : -1);
}
