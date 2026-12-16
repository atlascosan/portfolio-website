import { useLocale } from '../lib/i18n';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { convertPixels, doomKey, DoomAudio, DOOM_KEYS, download } from '../lib/doom';
import { useDesktop } from '../shell/context';

type Phase = 'intro' | 'loading' | 'running' | 'quit' | 'error';

/** The parts of the Emscripten module the window uses. */
type DoomModule = {
  FS: { writeFile(path: string, data: Uint8Array): void };
  HEAPU32: Uint32Array;
  _doom_start(): void;
  _doom_tick(): void;
  _doom_time(): number;
  _doom_key(pressed: number, key: number): void;
};
type Factory = (options: Record<string, unknown>) => Promise<DoomModule>;

const ENGINE_URL = '/games/doom/doom.mjs';

/**
 * Import the prebuilt engine as a plain ES module from public/. A native
 * import() keeps the bundler from rewriting it; the engine then finds its
 * .wasm file next to itself.
 */
const importEngine = new Function('url', 'return import(url)') as (url: string) => Promise<{ default: Factory }>;
const WAD_URL = '/games/doom/freedoom1.wad.gz';

/** Touch controls for phones and tablets: each button holds one Doom key. */
const PAD: { label: string; key: number; area: string }[] = [
  { label: '▲', key: DOOM_KEYS.up, area: 'up' },
  { label: '◀', key: DOOM_KEYS.left, area: 'left' },
  { label: '▶', key: DOOM_KEYS.right, area: 'right' },
  { label: '▼', key: DOOM_KEYS.down, area: 'down' },
];
const ACTIONS: { label: string; key: number }[] = [
  { label: 'Fire', key: DOOM_KEYS.fire },
  { label: 'Use', key: DOOM_KEYS.use },
];

function isExit(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && 'name' in error && (error as { name: string }).name === 'ExitStatus');
}

/**
 * Doom: the original engine compiled to WebAssembly, playing Freedoom's free levels.
 * The window drives the engine's loop, feeds it keys only while it has
 * focus, pauses when it loses focus, and plays its sound effects.
 */
export default function Doom() {
  const { t } = useLocale();
  const { close } = useDesktop();
  const [phase, setPhase] = useState<Phase>('intro');
  const [progress, setProgress] = useState(0);
  const [focused, setFocused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState('');
  const surface = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const engine = useRef<DoomModule | null>(null);
  const audio = useRef<DoomAudio | null>(null);
  const held = useRef(new Set<number>());
  const frame = useRef<{ image: ImageData; pixels: Uint32Array } | null>(null);
  const loop = useRef(0);
  const touch = typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches;

  const press = useCallback((key: number, down: boolean) => {
    const instance = engine.current;
    if (!instance) return;
    if (down) {
      if (held.current.has(key)) return; // ignore auto-repeat
      held.current.add(key);
    } else {
      if (!held.current.has(key)) return;
      held.current.delete(key);
    }
    instance._doom_key(down ? 1 : 0, key);
  }, []);

  /** Let go of everything, so nothing stays held while the window is away. */
  const releaseAll = useCallback(() => {
    for (const key of [...held.current]) press(key, false);
  }, [press]);

  // ---- Starting ----------------------------------------------------------------

  async function start() {
    setPhase('loading');
    setProgress(0);
    setError('');
    cancelAnimationFrame(loop.current);
    audio.current?.dispose();
    engine.current = null;
    frame.current = null;
    held.current.clear();
    const sound = new DoomAudio();
    sound.resume(); // inside the click, so the browser allows audio
    sound.setMuted(muted);
    audio.current = sound;
    try {
      const [wad, factory] = await Promise.all([
        download(WAD_URL, setProgress),
        importEngine(ENGINE_URL).then(module => module.default),
      ]);
      const instance = await factory({
        doomAudio: sound,
        print: () => {},
        printErr: () => {},
        onFrame: (pointer: number, width: number, height: number) => draw(pointer, width, height),
      });
      engine.current = instance;
      instance.FS.writeFile('/freedoom1.wad', wad);
      instance._doom_start();
      setPhase('running');
      window.setTimeout(() => surface.current?.focus({ preventScroll: true }), 0);
    } catch (reason) {
      if (isExit(reason)) {
        setPhase('quit');
        return;
      }
      setError('Doom could not start.');
      setPhase('error');
    }
  }

  function draw(pointer: number, width: number, height: number) {
    const instance = engine.current;
    const context = canvas.current?.getContext('2d');
    if (!instance || !context) return;
    if (!frame.current || frame.current.image.width !== width) {
      canvas.current!.width = width;
      canvas.current!.height = height;
      const image = context.createImageData(width, height);
      frame.current = { image, pixels: new Uint32Array(image.data.buffer) };
    }
    const start = pointer >>> 2;
    convertPixels(instance.HEAPU32.subarray(start, start + width * height), frame.current.pixels);
    context.putImageData(frame.current.image, 0, 0);
  }

  // ---- The game loop: one engine tic each time its clock advances ---------------------

  useEffect(() => {
    if (phase !== 'running' || !focused) return;
    let last = -1;
    const step = () => {
      const instance = engine.current;
      if (!instance) return;
      try {
        const now = instance._doom_time();
        if (now !== last) {
          last = now;
          instance._doom_tick();
        }
      } catch (reason) {
        releaseAll();
        if (isExit(reason)) setPhase('quit');
        else {
          setError('Doom stopped unexpectedly.');
          setPhase('error');
        }
        return;
      }
      loop.current = requestAnimationFrame(step);
    };
    loop.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(loop.current);
  }, [phase, focused, releaseAll]);

  useEffect(() => {
    audio.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => () => {
    cancelAnimationFrame(loop.current);
    audio.current?.dispose();
    engine.current = null;
  }, []);

  // ---- Input ---------------------------------------------------------------------------

  function onKey(event: KeyboardEvent<HTMLDivElement>, down: boolean) {
    if (phase !== 'running') return;
    // Leave Alt+F4 to the desktop so the window can still be closed.
    if (event.altKey && event.key === 'F4') return;
    const key = doomKey(event.code, event.key);
    if (key === null) return;
    event.preventDefault();
    event.stopPropagation();
    press(key, down);
  }

  function onPointer(event: PointerEvent<HTMLCanvasElement>, down: boolean) {
    if (phase !== 'running' || event.pointerType !== 'mouse' || event.button !== 0) return;
    press(DOOM_KEYS.fire, down);
  }

  const holdButton = (key: number) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      surface.current?.focus({ preventScroll: true });
      press(key, true);
    },
    onPointerUp: () => press(key, false),
    onPointerCancel: () => press(key, false),
    onLostPointerCapture: () => press(key, false),
  });

  return (
    <div className="doom">
      <nav className="menu-bar" aria-label={t("Doom menu")}>
        <div className="menu-bar-item"><button aria-pressed={!muted} onClick={() => setMuted(current => !current)}>{t("Sound:")}{" "}{muted ? t("Off") : t("On")}</button></div>
        <div className="menu-bar-item"><button disabled={phase !== 'running'} onClick={() => { surface.current?.focus(); press(DOOM_KEYS.escape, true); press(DOOM_KEYS.escape, false); }}>{t("Menu (Esc)")}</button></div>
        <div className="menu-bar-item"><button onClick={() => close('doom')}>{t("Exit")}</button></div>
      </nav>
      <div
        ref={surface}
        className="doom-surface"
        tabIndex={0}
        role="application"
        aria-label={t("Doom. Click to play; arrow keys or WASD move, Ctrl fires, Space uses.")}
        onKeyDown={event => onKey(event, true)}
        onKeyUp={event => onKey(event, false)}
        onFocus={() => { setFocused(true); audio.current?.resume(); }}
        onBlur={() => { setFocused(false); releaseAll(); }}
      >
        <canvas
          ref={canvas}
          className="doom-canvas"
          width={640}
          height={400}
          hidden={phase !== 'running'}
          onPointerDown={event => onPointer(event, true)}
          onPointerUp={event => onPointer(event, false)}
          onContextMenu={event => event.preventDefault()}
        />

        {phase === 'running' && !focused && (
          <button className="doom-paused" onClick={() => surface.current?.focus()}>
            <strong>{t("Paused")}</strong>
            <span>{t("Click to keep playing")}</span>
          </button>
        )}

        {phase === 'running' && touch && (
          <div className="doom-touch" aria-hidden="true">
            <div className="doom-pad">{PAD.map(entry => <button key={entry.area} style={{ gridArea: entry.area }} {...holdButton(entry.key)}>{t(entry.label)}</button>)}</div>
            <div className="doom-actions">
              {ACTIONS.map(entry => <button key={entry.label} {...holdButton(entry.key)}>{t(entry.label)}</button>)}
              <button {...holdButton(DOOM_KEYS.enter)}>Enter</button>
            </div>
          </div>
        )}

        {phase === 'intro' && (
          <div className="doom-intro">
            <h2>DOOM <span>{t("Freedoom · Phase 1")}</span></h2>
            <p>{t("The original Doom engine, compiled to WebAssembly, playing the levels of Freedoom, a free and open-source episode made for it.")}</p>
            <dl className="doom-controls">
              <dt>{t("Move")}</dt><dd>{t("Arrow keys or W A S D")}</dd>
              <dt>{t("Fire")}</dt><dd>{t("Ctrl, F or left click")}</dd>
              <dt>{t("Open doors")}</dt><dd>{t("Space or E")}</dd>
              <dt>{t("Run")}</dt><dd>Shift</dd>
              <dt>{t("Weapons")}</dt><dd>1 – 7</dd>
              <dt>{t("Map")}</dt><dd>Tab</dd>
            </dl>
            <button className="xp-button is-default" onClick={() => void start()}>{t("Play")}</button>
            <small>{t("Downloads about 10 MB the first time.")}</small>
          </div>
        )}

        {phase === 'loading' && (
          <div className="doom-intro" role="status">
            <h2>{t("Loading Doom…")}</h2>
            <div className="progress" aria-label={t("Download progress")} aria-valuenow={Math.round(progress * 100)} role="progressbar">
              <span style={{ width: `${progress * 100}%` }} />
            </div>
            <small>{Math.round(progress * 100)}%</small>
          </div>
        )}

        {(phase === 'quit' || phase === 'error') && (
          <div className="doom-intro" role="status">
            <h2>{phase === 'quit' ? t("Thanks for playing.") : t("Doom stopped.")}</h2>
            {error && <p>{t(error)}</p>}
            <div className="doom-buttons">
              <button className="xp-button is-default" onClick={() => void start()}>{t("Play again")}</button>
              <button className="xp-button" onClick={() => close('doom')}>{t("Close")}</button>
            </div>
          </div>
        )}
      </div>
      <footer className="status-bar">
        <span>{phase === 'running' ? (focused ? t("Playing — Esc opens the menu") : t("Paused")) : t("Doom engine (doomgeneric) · Freedoom levels")}</span>
        <span>GPL · BSD</span>
      </footer>
    </div>
  );
}
