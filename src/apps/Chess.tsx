import { useLocale } from '../lib/i18n';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { Chess as Rules, type Move, type Square } from 'chess.js';
import { PERSONAS, personaById, pickLine, type Persona, type PersonaId, type Reaction } from '../data/chess';
import { applyMove, parseUci, PIECE_NAMES, squareToXY, tokensFromBoard, xyToSquare, type Color, type PieceType, type Token } from '../lib/chessPieces';
import { chooseCasualMove, Engine } from '../lib/stockfish';
import { sound } from '../lib/sound';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

type Side = 'w' | 'b' | 'random';
type Status = 'setup' | 'playing' | 'over';
type Drag = { from: string; startX: number; startY: number; moved: boolean };
type Pending = { from: string; to: string };

const PROMOTIONS: PieceType[] = ['q', 'r', 'b', 'n'];

const pieceUrl = (color: Color, type: PieceType) => `/assets/chess/${color}${type.toUpperCase()}.svg`;
const wait = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

/** A plain-English result line for the end of a game. */
function resultOf(rules: Rules, player: Color, resigned: boolean): { text: string; reaction: Reaction } {
  if (resigned) return { text: 'You resigned.', reaction: 'win' };
  if (rules.isCheckmate()) {
    return rules.turn() === player ? { text: 'Checkmate — Atlas wins.', reaction: 'win' } : { text: 'Checkmate — you win!', reaction: 'loss' };
  }
  if (rules.isStalemate()) return { text: 'Stalemate — a draw.', reaction: 'draw' };
  if (rules.isThreefoldRepetition()) return { text: 'Draw by repetition.', reaction: 'draw' };
  if (rules.isInsufficientMaterial()) return { text: 'Draw — not enough material to mate.', reaction: 'draw' };
  return { text: 'Draw by the fifty-move rule.', reaction: 'draw' };
}

export default function Chess() {
  const { t } = useLocale();
  const { close } = useDesktop();
  const rules = useRef(new Rules());
  const engine = useRef<Engine | null>(null);
  const searchId = useRef(0);
  const [version, setVersion] = useState(0);
  const [tokens, setTokens] = useState<Token[]>(() => tokensFromBoard(rules.current.board()));
  const [personaId, setPersonaId] = useState<PersonaId>('atlas15');
  const [side, setSide] = useState<Side>('w');
  const [player, setPlayer] = useState<Color>('w');
  const [flipped, setFlipped] = useState(false);
  const [status, setStatus] = useState<Status>('setup');
  const [result, setResult] = useState('');
  const [thinking, setThinking] = useState(false);
  const [engineError, setEngineError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [speech, setSpeech] = useState('');
  const [focus, setFocus] = useState('e2');
  const [boardSize, setBoardSize] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const pieceNodes = useRef(new Map<number, HTMLElement>());
  const moveList = useRef<HTMLOListElement>(null);
  const persona = personaById(personaId);

  // ---- Engine lifetime --------------------------------------------------------

  useEffect(() => {
    let instance: Engine;
    try {
      instance = new Engine();
    } catch {
      setEngineError('The chess engine could not start in this browser.');
      return;
    }
    engine.current = instance;
    instance.ready.catch(() => setEngineError('The chess engine could not start in this browser.'));
    return () => {
      searchId.current += 1;
      instance.dispose();
      engine.current = null;
    };
  }, []);

  // ---- Board size -------------------------------------------------------------

  useLayoutEffect(() => {
    const node = wrap.current;
    if (!node) return;
    const measure = () => {
      const size = Math.floor(Math.min(node.clientWidth, node.clientHeight) / 8) * 8;
      if (size > 0) setBoardSize(size);
    };
    // Measure now, before the first paint, then whenever the window is resized.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    moveList.current?.scrollTo(0, moveList.current.scrollHeight);
  }, [version]);

  const say = useCallback((reaction: Reaction, chance = 1) => {
    if (Math.random() <= chance) setSpeech(pickLine(persona, reaction));
  }, [persona]);

  // ---- Applying moves ---------------------------------------------------------

  const finishIfOver = useCallback((resigned = false) => {
    const game = rules.current;
    if (!resigned && !game.isGameOver()) return false;
    const outcome = resultOf(game, player, resigned);
    setStatus('over');
    setResult(outcome.text);
    say(outcome.reaction);
    sound.play(outcome.reaction === 'loss' ? 'win' : outcome.reaction === 'win' ? 'error' : 'balloon');
    return true;
  }, [player, say]);

  const play = useCallback((from: string, to: string, promotion?: string, byAtlas = false): Move | null => {
    let made: Move;
    try {
      made = rules.current.move({ from, to, promotion });
    } catch {
      return null;
    }
    setTokens(current => applyMove(current, made));
    setLastMove({ from, to });
    setSelected(null);
    setVersion(v => v + 1);
    const check = rules.current.inCheck();
    sound.play(check ? 'check' : made.captured ? 'capture' : 'move');
    if (!finishIfOver()) {
      if (byAtlas && check) say('check');
      else if (byAtlas && made.captured) say('capture', 0.45);
      else if (!byAtlas && check) say('inCheck', 0.8);
    }
    return made;
  }, [finishIfOver, say]);

  // ---- Atlas's turn -------------------------------------------------------------

  useEffect(() => {
    if (status !== 'playing' || rules.current.turn() === player || engineError) return;
    const id = ++searchId.current;
    const fen = rules.current.fen();
    const style = persona.play;
    setThinking(true);
    (async () => {
      const instance = engine.current;
      if (!instance) return;
      const started = performance.now();
      const legal = rules.current.moves({ verbose: true }).map(m => `${m.from}${m.to}${m.promotion ?? ''}`);
      const search = style.kind === 'casual'
        ? instance.search(fen, `depth ${style.depth}`)
        : instance.search(fen, `movetime ${style.movetime}`);
      const outcome = await search;
      const choice = style.kind === 'casual' ? chooseCasualMove(outcome, legal, style) : outcome.best;
      const [least, most] = persona.thinkMs;
      await wait(Math.max(0, least + Math.random() * (most - least) - (performance.now() - started)));
      if (id !== searchId.current) return;
      const uci = parseUci(choice);
      setThinking(false);
      if (uci) play(uci.from, uci.to, uci.promotion, true);
    })().catch(() => {
      if (id !== searchId.current) return;
      setThinking(false);
      setEngineError('The chess engine stopped responding. Start a new game to try again.');
    });
  }, [version, status, player, persona, engineError, play]);

  // ---- Starting and ending games -----------------------------------------------

  async function start() {
    searchId.current += 1;
    const colour: Color = side === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : side;
    rules.current = new Rules();
    setTokens(tokensFromBoard(rules.current.board()));
    setPlayer(colour);
    setFlipped(colour === 'b');
    setLastMove(null);
    setSelected(null);
    setPending(null);
    setResult('');
    setThinking(false);
    setEngineError('');
    setFocus(colour === 'w' ? 'e2' : 'e7');
    setSpeech(pickLine(persona, 'start'));
    const instance = engine.current;
    try {
      await instance?.ready;
      await instance?.newGame();
      await instance?.configure(persona.play.kind === 'limited'
        ? { UCI_LimitStrength: true, UCI_Elo: persona.play.elo, MultiPV: 1 }
        : { UCI_LimitStrength: false, MultiPV: persona.play.candidates });
    } catch {
      setEngineError('The chess engine could not start in this browser.');
    }
    setStatus('playing');
    setVersion(v => v + 1);
    sound.play('deal');
  }

  function undo() {
    if (thinking || status === 'setup') return;
    searchId.current += 1;
    const game = rules.current;
    // Take back Atlas's reply and your move, so it is your turn again.
    if (game.turn() === player && game.history().length >= 2) {
      game.undo();
      game.undo();
    } else if (game.turn() !== player && game.history().length >= 1) {
      game.undo();
    } else {
      return;
    }
    const previous = game.history({ verbose: true }).at(-1);
    setTokens(tokensFromBoard(game.board()));
    setLastMove(previous ? { from: previous.from, to: previous.to } : null);
    setSelected(null);
    setStatus('playing');
    setResult('');
    setVersion(v => v + 1);
  }

  function resign() {
    if (status !== 'playing') return;
    searchId.current += 1;
    setThinking(false);
    finishIfOver(true);
  }

  // ---- Your input -----------------------------------------------------------------

  const legalFrom = useMemo(() => {
    const map = new Map<string, Move[]>();
    if (status !== 'playing') return map;
    for (const move of rules.current.moves({ verbose: true })) map.set(move.from, [...(map.get(move.from) ?? []), move]);
    return map;
    // `rules` is a ref; `version` changes whenever the position does.
  }, [version, status]);

  const yourTurn = status === 'playing' && !thinking && rules.current.turn() === player;
  const targets = new Set<string>((selected ? legalFrom.get(selected) ?? [] : []).map(move => move.to));

  function attempt(from: string, to: string) {
    const options = (legalFrom.get(from) ?? []).filter(move => move.to === to);
    if (!options.length) return false;
    if (options.some(move => move.promotion)) {
      setPending({ from, to });
      return true;
    }
    return Boolean(play(from, to));
  }

  function activate(square: string) {
    if (!yourTurn) return;
    if (selected && targets.has(square)) {
      attempt(selected, square);
      return;
    }
    const piece = rules.current.get(square as Square);
    setSelected(piece && piece.color === player && square !== selected ? square : null);
  }

  function squareAt(clientX: number, clientY: number): string | null {
    const rect = board.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor(((clientX - rect.left) / rect.width) * 8);
    const row = Math.floor(((clientY - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    return xyToSquare(col, row, flipped);
  }

  function tokenAt(square: string) {
    return tokens.find(token => token.square === square);
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0 || !yourTurn || pending) return;
    const square = squareAt(event.clientX, event.clientY);
    if (!square) return;
    const piece = rules.current.get(square as Square);
    if (piece && piece.color === player) {
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { from: square, startX: event.clientX, startY: event.clientY, moved: false };
      setSelected(square);
      setFocus(square);
    }
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    if (!state) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
    state.moved = true;
    const token = tokenAt(state.from);
    const node = token && pieceNodes.current.get(token.id);
    if (!node) return;
    const { col, row } = squareToXY(state.from, flipped);
    const cell = boardSize / 8;
    node.classList.add('is-dragging');
    node.style.transform = `translate3d(${col * cell + dx}px, ${row * cell + dy}px, 0) scale(1.1)`;
  }

  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    drag.current = null;
    const square = squareAt(event.clientX, event.clientY);
    if (state?.moved) {
      const token = tokenAt(state.from);
      const node = token && pieceNodes.current.get(token.id);
      if (node) {
        node.classList.remove('is-dragging');
        const { col, row } = squareToXY(state.from, flipped);
        node.style.transform = `translate3d(${col * (boardSize / 8)}px, ${row * (boardSize / 8)}px, 0)`;
      }
      if (square && square !== state.from && !attempt(state.from, square)) sound.play('error');
      return;
    }
    if (!state && square) activate(square);
    else if (state && square && selected && square !== state.from) activate(square);
  }

  function onSquareKey(event: KeyboardEvent<HTMLButtonElement>, square: string) {
    const { col, row } = squareToXY(square, flipped);
    const moves: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
    if (event.key in moves) {
      event.preventDefault();
      const [dc, dr] = moves[event.key];
      const next = xyToSquare(Math.min(7, Math.max(0, col + dc)), Math.min(7, Math.max(0, row + dr)), flipped);
      setFocus(next);
      board.current?.querySelector<HTMLButtonElement>(`[data-square="${next}"]`)?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate(square);
    } else if (event.key === 'Escape') {
      setSelected(null);
    }
  }

  // ---- Rendering ----------------------------------------------------------------------

  const cell = boardSize / 8;
  const history = rules.current.history();
  const pairs: [string, string | undefined][] = [];
  for (let i = 0; i < history.length; i += 2) pairs.push([history[i], history[i + 1]]);
  const kingInCheck = status !== 'setup' && rules.current.inCheck()
    ? tokens.find(token => token.type === 'k' && token.color === rules.current.turn())?.square
    : undefined;
  const statusText = engineError || result || (status === 'setup' ? 'Choose an opponent' : thinking ? 'Atlas is thinking…' : rules.current.inCheck() ? 'Check! Your move' : 'Your move');

  const squares = [];
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const square = xyToSquare(col, row, flipped);
      const piece = status === 'setup' ? null : rules.current.get(square as Square);
      const light = (col + row) % 2 === 0;
      const classes = [
        'square', light ? 'is-light' : 'is-dark',
        lastMove && (lastMove.from === square || lastMove.to === square) ? 'is-last' : '',
        selected === square ? 'is-selected' : '',
        targets.has(square) ? (piece ? 'is-capture' : 'is-target') : '',
        kingInCheck === square ? 'is-check' : '',
      ].filter(Boolean).join(' ');
      squares.push(
        <button
          key={square}
          data-square={square}
          className={classes}
          tabIndex={square === focus ? 0 : -1}
          aria-label={`${square}${piece ? `, ${t(piece.color === 'w' ? 'white' : 'black')} ${t(PIECE_NAMES[piece.type as PieceType])}` : ''}${targets.has(square) ? `, ${t('legal move')}` : ''}`}
          aria-pressed={selected === square}
          onKeyDown={event => onSquareKey(event, square)}
          onFocus={() => setFocus(square)}
        >
          {col === 0 && <span className="coord coord-rank" aria-hidden="true">{square[1]}</span>}
          {row === 7 && <span className="coord coord-file" aria-hidden="true">{square[0]}</span>}
        </button>,
      );
    }
  }

  return (
    <div className="chess">
      <nav className="menu-bar" aria-label={t("Chess menu")}>
        <div className="menu-bar-item"><button onClick={() => { searchId.current += 1; setThinking(false); setStatus('setup'); }}>{t("New Game…")}</button></div>
        <div className="menu-bar-item"><button disabled={thinking || status !== 'playing'} onClick={undo}>{t("Undo")}</button></div>
        <div className="menu-bar-item"><button onClick={() => setFlipped(current => !current)}>{t("Flip Board")}</button></div>
        <div className="menu-bar-item"><button disabled={status !== 'playing'} onClick={resign}>{t("Resign")}</button></div>
        <div className="menu-bar-item"><button onClick={() => close('chess')}>{t("Exit")}</button></div>
      </nav>
      <div className="chess-main">
        <div className="board-wrap" ref={wrap}>
          <div
            ref={board}
            className="board"
            style={{ width: boardSize, height: boardSize, '--cell': `${cell}px` } as CSSProperties}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            role="grid"
            aria-label={t('Chess board, you play {color}', { color: t(player === 'w' ? 'white' : 'black') })}
          >
            {squares}
            {status !== 'setup' && tokens.map(token => {
              const { col, row } = squareToXY(token.square, flipped);
              return (
                <img
                  key={token.id}
                  ref={node => { if (node) pieceNodes.current.set(token.id, node); else pieceNodes.current.delete(token.id); }}
                  className="piece"
                  src={pieceUrl(token.color, token.type)}
                  alt=""
                  draggable={false}
                  style={{ width: cell, height: cell, transform: `translate3d(${col * cell}px, ${row * cell}px, 0)` }}
                />
              );
            })}
            {pending && (() => {
              const { col, row } = squareToXY(pending.to, flipped);
              return (
                <div className="promotion" style={{ left: col * cell, top: row < 4 ? row * cell : (row - 3) * cell }} role="dialog" aria-label={t("Promote to")}>
                  {(row < 4 ? PROMOTIONS : [...PROMOTIONS].reverse()).map(type => (
                    <button key={type} aria-label={t('Promote to {piece}', { piece: t(PIECE_NAMES[type]) })} onClick={() => { play(pending.from, pending.to, type); setPending(null); }}>
                      <img src={pieceUrl(player, type)} alt="" />
                    </button>
                  ))}
                </div>
              );
            })()}
          </div>
        </div>
        <aside className="chess-side">
          <div className="opponent-card">
            <span className="opponent-avatar"><Icon name="user" size={44} /><b>{persona.age}</b></span>
            <div>
              <strong>{t(persona.name)}</strong>
              <span>{t('about {elo} Elo', { elo: persona.elo })}</span>
            </div>
          </div>
          {speech && status !== 'setup' && <p className="speech" key={speech} role="status">{t(speech)}</p>}
          <p className={`chess-status ${thinking ? 'is-thinking' : ''}`} role="status">{thinking && <span className="hourglass" aria-hidden="true" />}{t(statusText)}</p>
          <ol className="move-list" ref={moveList} aria-label={t("Moves")}>
            {pairs.map(([white, black], index) => <li key={index}><span>{index + 1}.</span><span>{white}</span><span>{black ?? ''}</span></li>)}
          </ol>
        </aside>
        {status === 'setup' && (
          <div className="chess-setup" role="dialog" aria-label={t("New game")}>
            <h2>{t("Who do you want to play?")}</h2>
            <div className="opponents" role="radiogroup" aria-label={t("Opponent")}>
              {PERSONAS.map(entry => <OpponentCard key={entry.id} persona={entry} chosen={entry.id === personaId} onChoose={() => setPersonaId(entry.id)} />)}
            </div>
            <div className="side-choice" role="radiogroup" aria-label={t("Your colour")}>
              <span>{t("You play:")}</span>
              {([['w', 'White'], ['b', 'Black'], ['random', 'Random']] as const).map(([value, label]) => (
                <label key={value} className="check-row"><input type="radio" name="side" checked={side === value} onChange={() => setSide(value)} />{t(label)}</label>
              ))}
            </div>
            <button className="xp-button is-default" onClick={() => void start()}>{t("Start Game")}</button>
          </div>
        )}
        {status === 'over' && (
          <div className="chess-over" role="dialog" aria-label={t("Game over")}>
            <strong>{t(result)}</strong>
            <span>{t('{name} says:', { name: t(persona.name) })} “{t(speech)}”</span>
            <div>
              <button className="xp-button is-default" onClick={() => void start()}>{t("Rematch")}</button>
              <button className="xp-button" onClick={() => setStatus('setup')}>{t("Change Opponent")}</button>
            </div>
          </div>
        )}
      </div>
      <footer className="status-bar"><span>{t(statusText)}</span><span>{t("Engine: Stockfish 19")}</span></footer>
    </div>
  );
}

function OpponentCard({ persona, chosen, onChoose }: { persona: Persona; chosen: boolean; onChoose: () => void }) {
  const { t } = useLocale();
  return (
    <button role="radio" aria-checked={chosen} className={`opponent ${chosen ? 'is-chosen' : ''}`} onClick={onChoose}>
      <span className="opponent-avatar"><Icon name="user" size={40} /><b>{persona.age}</b></span>
      <strong>{t(persona.name)}</strong>
      <span className="opponent-elo">{t('about {elo} Elo', { elo: persona.elo })}</span>
      <span className="opponent-blurb">{t(persona.blurb)}</span>
    </button>
  );
}
