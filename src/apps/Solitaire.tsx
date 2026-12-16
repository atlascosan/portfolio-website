import { useLocale } from '../lib/i18n';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import {
  canAutoComplete, cardName, deal, drawFromStock, isRed, isWon, move, nextFoundationMove, pickUp, RANK_NAMES, SUIT_NAMES,
  smartTarget, type Card, type DrawMode, type Game, type PileRef,
} from '../lib/solitaire';
import { motion } from '../lib/motion';
import { sound } from '../lib/sound';
import { useDesktop } from '../shell/context';

/** Suit shapes drawn as paths, so they never fall back to a colour emoji font. */
const SUIT_PATHS = [
  'M10 1C6 6 2 8.6 2 12.1 2 14.5 3.9 16 6 16c1.4 0 2.6-.6 3.2-1.6-.2 1.9-.9 3.2-2.2 4.6h6c-1.3-1.4-2-2.7-2.2-4.6.6 1 1.8 1.6 3.2 1.6 2.1 0 4-1.5 4-3.9C18 8.6 14 6 10 1z',
  'M10 18.2C3.5 13.2 1 9.9 1 6.6 1 4 3 2 5.4 2c1.9 0 3.5 1.1 4.6 2.8C11.1 3.1 12.7 2 14.6 2 17 2 19 4 19 6.6c0 3.3-2.5 6.6-9 11.6z',
  'M10 1l7.2 9L10 19 2.8 10z',
  'M10 1.6a3.7 3.7 0 0 0-3.5 4.9A3.7 3.7 0 1 0 8.9 13c-.2 2.5-.9 4.1-2.4 5.6h7c-1.5-1.5-2.2-3.1-2.4-5.6a3.7 3.7 0 1 0 2.4-6.5A3.7 3.7 0 0 0 10 1.6z',
];

function SuitMark({ suit, className }: { suit: number; className?: string }) {
  return <svg className={className} viewBox="0 0 20 20" aria-hidden="true"><path d={SUIT_PATHS[suit]} /></svg>;
}

function CardFace({ card }: { card: Card }) {
  const rank = RANK_NAMES[card.rank];
  return (
    <>
      <span className="card-corner"><b>{rank}</b><SuitMark suit={card.suit} /></span>
      <span className="card-corner is-flipped"><b>{rank}</b><SuitMark suit={card.suit} /></span>
      {card.rank > 10
        ? <span className="card-court"><b>{rank}</b><SuitMark suit={card.suit} /></span>
        : <SuitMark suit={card.suit} className={card.rank === 1 ? 'card-pip is-ace' : 'card-pip'} />}
    </>
  );
}

// ---- Geometry ---------------------------------------------------------------

type Geometry = { width: number; height: number; left: number; cardW: number; cardH: number; gap: number; tableauY: number };
type Placed = { card: Card; pile: PileRef; index: number; x: number; y: number; z: number };

function geometryFor(width: number, height: number): Geometry {
  const gap = Math.max(5, Math.round(width * 0.018));
  const cardW = Math.max(30, Math.min(88, Math.floor((width - gap * 8) / 7)));
  const cardH = Math.round(cardW * 1.4);
  const left = Math.round((width - (7 * cardW + 6 * gap)) / 2);
  return { width, height, left, cardW, cardH, gap, tableauY: gap * 2 + cardH };
}

const columnX = (g: Geometry, column: number) => g.left + column * (g.cardW + g.gap);

function layout(game: Game, g: Geometry): Placed[] {
  const placed: Placed[] = [];
  game.stock.forEach((card, index) => {
    // A slight step every few cards makes the stock read as a pile.
    const step = Math.floor(index / 8);
    placed.push({ card, pile: { kind: 'stock' }, index, x: columnX(g, 0) + step, y: g.gap - step, z: index });
  });
  const fanned = game.draw === 3 ? 3 : 1;
  game.waste.forEach((card, index) => {
    const fanIndex = Math.max(0, index - (game.waste.length - fanned));
    placed.push({ card, pile: { kind: 'waste' }, index, x: columnX(g, 1) + fanIndex * g.cardW * 0.22, y: g.gap, z: 100 + index });
  });
  game.foundations.forEach((pile, f) => pile.forEach((card, index) => {
    placed.push({ card, pile: { kind: 'foundation', index: f }, index, x: columnX(g, 3 + f), y: g.gap, z: 200 + index });
  }));
  const available = g.height - g.tableauY - g.gap - g.cardH;
  game.tableau.forEach((pile, t) => {
    const down = g.cardH * 0.11;
    const up = g.cardH * 0.27;
    const needed = pile.slice(0, -1).reduce((sum, card) => sum + (card.up ? up : down), 0);
    // Squeeze long columns so the last card always stays on the table.
    const squeeze = needed > available && needed > 0 ? Math.max(0.2, available / needed) : 1;
    let y = g.tableauY;
    pile.forEach((card, index) => {
      placed.push({ card, pile: { kind: 'tableau', index: t }, index, x: columnX(g, t), y, z: 300 + index });
      y += (card.up ? up : down) * squeeze;
    });
  });
  return placed;
}

/** The order cards fly out during the deal: row by row, as a person deals. */
function dealOrder(game: Game): Map<number, number> {
  const order = new Map<number, number>();
  let n = 0;
  for (let row = 0; row < 7; row += 1) {
    for (let column = row; column < 7; column += 1) order.set(game.tableau[column][row].id, n++);
  }
  return order;
}

const transformOf = (x: number, y: number) => `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;

type Drag = { ids: number[]; from: PileRef; index: number; startX: number; startY: number; origins: { x: number; y: number; z: number }[]; moved: boolean };
type DealPhase = 'stacked' | 'dealing' | 'idle';

const HISTORY_LIMIT = 100;

export default function Solitaire() {
  const { t, locale } = useLocale();
  const { close } = useDesktop();
  const [drawMode, setDrawMode] = useState<DrawMode>(1);
  const [initial] = useState(() => deal(Date.now(), 1));
  const [game, setGame] = useState(initial);
  const [history, setHistory] = useState<Game[]>([]);
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [phase, setPhase] = useState<DealPhase>('stacked');
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [won, setWon] = useState(false);
  const [menu, setMenu] = useState<'Game' | 'Help' | null>(null);
  const [help, setHelp] = useState(false);
  const [message, setMessage] = useState('');
  const table = useRef<HTMLDivElement>(null);
  const cards = useRef(new Map<number, HTMLElement>());
  const drag = useRef<Drag | null>(null);
  const autoTimer = useRef(0);
  /** Deal order of the current game's tableau, fixed when the cards are dealt. */
  const order = useRef<Map<number, number> | null>(null);
  if (!order.current) order.current = dealOrder(initial);

  // ---- Measuring the table ---------------------------------------------------

  useLayoutEffect(() => {
    const node = table.current;
    if (!node) return;
    const measure = () => {
      if (node.clientWidth > 0) setGeometry(geometryFor(node.clientWidth, node.clientHeight));
    };
    // Measure now, before the first paint, then whenever the window is resized.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const placed = useMemo(() => (geometry ? layout(game, geometry) : []), [game, geometry]);
  const byId = useMemo(() => new Map(placed.map(entry => [entry.card.id, entry])), [placed]);

  // ---- Dealing ---------------------------------------------------------------

  useEffect(() => {
    if (phase !== 'stacked' || !geometry) return;
    if (motion.reduced) {
      setPhase('idle');
      return;
    }
    // A short timer rather than an animation frame: the stacked positions must
    // paint first, and frames never arrive while the page is in the background.
    const timer = window.setTimeout(() => {
      setPhase('dealing');
      sound.play('deal');
    }, 60);
    return () => window.clearTimeout(timer);
  }, [phase, geometry]);

  useEffect(() => {
    if (phase !== 'dealing') return;
    const timer = window.setTimeout(() => setPhase('idle'), 28 * 28 + 400);
    return () => window.clearTimeout(timer);
  }, [phase]);

  const newGame = useCallback((mode: DrawMode = drawMode) => {
    window.clearTimeout(autoTimer.current);
    setDrawMode(mode);
    const fresh = deal(Date.now(), mode);
    order.current = dealOrder(fresh);
    setGame(fresh);
    setHistory([]);
    setElapsed(0);
    setRunning(false);
    setWon(false);
    setMessage('');
    setPhase('stacked');
    for (const node of cards.current.values()) for (const animation of node.getAnimations()) animation.cancel();
  }, [drawMode]);

  // ---- Clock -----------------------------------------------------------------

  useEffect(() => {
    if (!running || won) return;
    const timer = window.setInterval(() => setElapsed(seconds => Math.min(9999, seconds + 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running, won]);

  // ---- Applying moves --------------------------------------------------------

  const commit = useCallback((next: Game | null, cue: 'card' | 'deal' = 'card') => {
    if (!next) return false;
    setHistory(past => [...past.slice(-HISTORY_LIMIT + 1), game]);
    setGame(next);
    setRunning(true);
    setMessage('');
    sound.play(cue);
    return true;
  }, [game]);

  const undo = useCallback(() => {
    if (!history.length || won) return;
    window.clearTimeout(autoTimer.current);
    setGame(history[history.length - 1]);
    setHistory(past => past.slice(0, -1));
  }, [history, won]);

  const tryMove = useCallback((from: PileRef, index: number, to: PileRef | null) => {
    if (!to) return false;
    return commit(move(game, from, index, to));
  }, [commit, game]);

  // Win detection, and finishing by itself once every card is face up.
  useEffect(() => {
    if (isWon(game) && !won) {
      setWon(true);
      setRunning(false);
      sound.play('win');
      celebrate();
      return;
    }
    if (canAutoComplete(game) && phase === 'idle' && !drag.current) {
      autoTimer.current = window.setTimeout(() => {
        const step = nextFoundationMove(game);
        if (step) commit(move(game, step.from, step.index, step.to));
      }, motion.reduced ? 20 : 110);
      return () => window.clearTimeout(autoTimer.current);
    }
  }, [game, won, phase, commit]);

  /** Cards burst from the foundations and tumble off the table. */
  function celebrate() {
    if (motion.reduced || !geometry) return;
    const g = geometry;
    let i = 0;
    for (const [id, node] of cards.current) {
      const start = byId.get(id);
      if (!start) continue;
      const direction = Math.random() < 0.5 ? -1 : 1;
      const vx = direction * (90 + Math.random() * 260);
      const vy = -(260 + Math.random() * 380);
      const spin = direction * (180 + Math.random() * 540);
      const frames: Keyframe[] = [];
      for (let step = 0; step <= 24; step += 1) {
        const t = step / 24 * 1.6;
        const x = start.x + vx * t;
        const y = start.y + vy * t + 0.5 * 980 * t * t;
        frames.push({ transform: `${transformOf(x, y)} rotate(${spin * t}deg)`, opacity: y > g.height + g.cardH ? 0 : 1 });
      }
      node.animate(frames, { duration: 1600, delay: i * 22, easing: 'linear', fill: 'forwards' });
      i += 1;
    }
  }

  // ---- Pointer input ---------------------------------------------------------

  function pileFromSlot(slot: string): PileRef | null {
    const [kind, value] = slot.split('-');
    if (kind === 'stock') return { kind: 'stock' };
    if (kind === 'foundation' || kind === 'tableau') return { kind, index: Number(value) };
    return null;
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || won || phase !== 'idle') return;
    const target = event.target as HTMLElement;
    const cardNode = target.closest<HTMLElement>('[data-card]');
    const slot = target.closest<HTMLElement>('[data-slot]')?.dataset.slot;
    if (!cardNode) {
      if (slot === 'stock') commit(drawFromStock(game), 'deal');
      return;
    }
    const entry = byId.get(Number(cardNode.dataset.card));
    if (!entry) return;
    if (entry.pile.kind === 'stock') {
      commit(drawFromStock(game), 'deal');
      return;
    }
    const run = pickUp(game, entry.pile, entry.index);
    if (!run) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      ids: run.map(card => card.id),
      from: entry.pile,
      index: entry.index,
      startX: event.clientX,
      startY: event.clientY,
      origins: run.map(card => byId.get(card.id)!),
      moved: false,
    };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved) {
      if (Math.abs(dx) + Math.abs(dy) < 5) return;
      state.moved = true;
    }
    state.ids.forEach((id, k) => {
      const node = cards.current.get(id);
      if (!node) return;
      node.classList.add('is-dragging');
      node.style.transform = `${transformOf(state.origins[k].x + dx, state.origins[k].y + dy)} rotate(${Math.max(-4, Math.min(4, dx / 60))}deg)`;
      node.style.zIndex = String(2000 + k);
    });
  }

  /** The pile the dragged cards overlap most when they are dropped. */
  function dropTarget(x: number, y: number): PileRef | null {
    if (!geometry) return null;
    const g = geometry;
    let best: PileRef | null = null;
    let bestArea = 0;
    const consider = (ref: PileRef, left: number, top: number, bottom: number) => {
      const w = Math.max(0, Math.min(x + g.cardW, left + g.cardW) - Math.max(x, left));
      const h = Math.max(0, Math.min(y + g.cardH, bottom) - Math.max(y, top));
      if (w * h > bestArea) {
        bestArea = w * h;
        best = ref;
      }
    };
    for (let f = 0; f < 4; f += 1) consider({ kind: 'foundation', index: f }, columnX(g, 3 + f), g.gap, g.gap + g.cardH);
    game.tableau.forEach((pile, t) => {
      const last = pile.length ? byId.get(pile[pile.length - 1].id) : null;
      consider({ kind: 'tableau', index: t }, columnX(g, t), g.tableauY, (last ? last.y : g.tableauY) + g.cardH);
    });
    return best;
  }

  function restore(state: Drag) {
    state.ids.forEach((id, k) => {
      const node = cards.current.get(id);
      if (!node) return;
      node.classList.remove('is-dragging');
      node.style.transform = transformOf(state.origins[k].x, state.origins[k].y);
      node.style.zIndex = String(state.origins[k].z);
    });
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    drag.current = null;
    if (!state) return;
    if (!state.moved) {
      // A click sends the card wherever it can usefully go.
      if (!tryMove(state.from, state.index, smartTarget(game, state.from, state.index))) {
        sound.play('error');
        setMessage('That card has nowhere to go yet.');
      }
      return;
    }
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    const target = dropTarget(state.origins[0].x + dx, state.origins[0].y + dy);
    restore(state);
    if (!target || !tryMove(state.from, state.index, target)) sound.play('error');
  }

  function onCardKey(event: KeyboardEvent<HTMLElement>, entry: Placed) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (entry.pile.kind === 'stock') commit(drawFromStock(game), 'deal');
    else if (!tryMove(entry.pile, entry.index, smartTarget(game, entry.pile, entry.index))) sound.play('error');
  }

  // Keyboard shortcuts while the window is focused.
  function onKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'F2') {
      event.preventDefault();
      newGame();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
      event.preventDefault();
      undo();
    }
  }

  // ---- Rendering --------------------------------------------------------------

  const g = geometry;
  const stockEmpty = !game.stock.length;
  const style = g ? ({ '--cw': `${g.cardW}px`, '--ch': `${g.cardH}px` } as CSSProperties) : undefined;
  const choose = (action: () => void) => { setMenu(null); action(); };

  return (
    <div className="solitaire" onKeyDown={onKey}>
      <nav className="menu-bar" aria-label={t("Solitaire menu")}>
        {(['Game', 'Help'] as const).map(name => (
          <div className="menu-bar-item" key={name}>
            <button aria-haspopup="menu" aria-expanded={menu === name} onClick={() => setMenu(menu === name ? null : name)}>{t(name)}</button>
            {menu === name && (
              <div className="menu-popup" role="menu">
                {name === 'Game' ? <>
                  <button role="menuitem" onClick={() => choose(() => newGame())}>{t("Deal")}<span className="menu-key">F2</span></button>
                  <button role="menuitem" disabled={!history.length || won} onClick={() => choose(undo)}>{t("Undo")}<span className="menu-key">Ctrl+Z</span></button>
                  <div className="menu-separator" role="separator" />
                  <button role="menuitemradio" aria-checked={drawMode === 1} onClick={() => choose(() => newGame(1))}><span className="menu-check" aria-hidden="true">{drawMode === 1 ? '•' : ''}</span>{t("Draw One")}</button>
                  <button role="menuitemradio" aria-checked={drawMode === 3} onClick={() => choose(() => newGame(3))}><span className="menu-check" aria-hidden="true">{drawMode === 3 ? '•' : ''}</span>{t("Draw Three")}</button>
                  <div className="menu-separator" role="separator" />
                  <button role="menuitem" onClick={() => choose(() => close('solitaire'))}>{t("Exit")}</button>
                </> : <button role="menuitem" onClick={() => choose(() => setHelp(true))}>{t("How to Play")}</button>}
              </div>
            )}
          </div>
        ))}
      </nav>
      {help && (
        <div className="info-bar" role="status">{t("Build four piles from Ace to King, one per suit. On the table, stack cards downward in alternating colours; only a King can fill an empty column. Drag cards, or click one to send it wherever it fits.")}<button onClick={() => setHelp(false)} aria-label={t("Dismiss help")}>×</button>
        </div>
      )}
      <div
        ref={table}
        className={`felt ${phase === 'dealing' ? 'is-dealing' : ''}`}
        style={style}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onLostPointerCapture={() => { if (drag.current) { restore(drag.current); drag.current = null; } }}
        role="application"
        aria-label={t("Solitaire table")}
      >
        {g && <>
          <button className="slot slot-stock" data-slot="stock" style={{ transform: transformOf(columnX(g, 0), g.gap) }} aria-label={stockEmpty ? t("Turn the waste pile back over") : t("Deal from the stock")} tabIndex={stockEmpty ? 0 : -1} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); commit(drawFromStock(game), 'deal'); } }}>
            {stockEmpty && <span className={game.waste.length ? 'slot-recycle' : 'slot-empty'} aria-hidden="true" />}
          </button>
          {[0, 1, 2, 3].map(f => <div key={f} className="slot slot-foundation" data-slot={`foundation-${f}`} style={{ transform: transformOf(columnX(g, 3 + f), g.gap) }} aria-hidden="true"><span>A</span></div>)}
          {[0, 1, 2, 3, 4, 5, 6].map(t => <div key={t} className="slot" data-slot={`tableau-${t}`} style={{ transform: transformOf(columnX(g, t), g.tableauY) }} aria-hidden="true" />)}
        </>}

        {g && [...placed].sort((a, b) => a.card.id - b.card.id).map(entry => {
          const { card } = entry;
          const stacked = phase === 'stacked' && entry.pile.kind === 'tableau';
          const x = stacked ? columnX(g, 0) : entry.x;
          const y = stacked ? g.gap : entry.y;
          const delay = phase === 'dealing' && entry.pile.kind === 'tableau' ? (order.current?.get(card.id) ?? 0) * 28 : 0;
          const interactive = card.up && (entry.pile.kind === 'tableau' || entry.index === pileLength(game, entry.pile) - 1);
          return (
            <div
              key={card.id}
              ref={node => { if (node) cards.current.set(card.id, node); else cards.current.delete(card.id); }}
              data-card={card.id}
              className={`card ${card.up ? (isRed(card) ? 'is-red' : 'is-black') : 'is-down'}`}
              style={{ transform: transformOf(x, y), zIndex: entry.z, transitionDelay: delay ? `${delay}ms` : undefined }}
              role={interactive || entry.pile.kind === 'stock' ? 'button' : undefined}
              tabIndex={interactive || (entry.pile.kind === 'stock' && entry.index === game.stock.length - 1) ? 0 : -1}
              aria-label={card.up ? (locale === 'tr' ? t('{suit} {rank}', { suit: t(SUIT_NAMES[card.suit]), rank: t({ 1: 'Ace', 11: 'Jack', 12: 'Queen', 13: 'King' }[card.rank] ?? String(card.rank)) }) : cardName(card)) : entry.pile.kind === 'stock' ? t("Deal from the stock") : t("Face-down card")}
              onKeyDown={event => onCardKey(event, entry)}
            >
              {card.up ? <CardFace card={card} /> : <span className="card-back" aria-hidden="true" />}
            </div>
          );
        })}

        {won && (
          <div className="game-over" role="dialog" aria-label={t("You won")}>
            <strong>{t("You won!")}</strong>
            <span>{t("Score")}{" "}{game.score} · {t('{seconds} seconds · {moves} moves', { seconds: elapsed, moves: game.moves })}</span>
            <button className="xp-button is-default" onClick={() => newGame()}>{t("Deal Again")}</button>
          </div>
        )}
      </div>
      <footer className="status-bar">
        <span role="status">{t(message || (won ? 'Congratulations!' : drawMode === 3 ? 'Draw Three' : 'Draw One'))}</span>
        <span>{t("Score:")}{" "}{game.score}</span>
        <span>{t("Time:")}{" "}{elapsed}</span>
      </footer>
    </div>
  );
}

function pileLength(game: Game, ref: PileRef): number {
  if (ref.kind === 'stock') return game.stock.length;
  if (ref.kind === 'waste') return game.waste.length;
  if (ref.kind === 'foundation') return game.foundations[ref.index].length;
  return game.tableau[ref.index].length;
}
