import { useLocale } from '../lib/i18n';
import { useLayoutEffect, useRef, type Dispatch, type PointerEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { constrainDrag, type Bounds, type DesktopWindow, type Viewport, type WindowAction } from '../lib/windows';
import { clearMotion, playOpen, playResize, playRestore } from '../lib/motion';
import Icon from './Icon';

type Props = {
  window: DesktopWindow;
  viewport: Viewport;
  active: boolean;
  zIndex: number;
  dispatch: Dispatch<WindowAction>;
  onClose: (id: DesktopWindow['id']) => void;
  onMinimize: (id: DesktopWindow['id']) => void;
  onMaximize: (id: DesktopWindow['id']) => void;
  children: ReactNode;
};

type Gesture = { startX: number; startY: number; origin: Bounds; edge?: string; current: Bounds; moved: boolean };

const EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'] as const;

function boundsOf(win: DesktopWindow): Bounds {
  return { x: win.x, y: win.y, width: win.width, height: win.height };
}

/**
 * A draggable, resizable XP window.
 *
 * While a drag or resize is in progress the element is moved directly, without
 * React state, so the gesture stays on the compositor however heavy the
 * window's content is. The final bounds are committed once, on release.
 */
export default function Window({ window: win, viewport, active, zIndex, dispatch, onClose, onMinimize, onMaximize, children }: Props) {
  const { t } = useLocale();
  const element = useRef<HTMLElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const previous = useRef<DesktopWindow | null>(null);
  const latest = useRef(win);
  latest.current = win;

  // Entrance, restore-from-taskbar and maximise/restore transitions.
  useLayoutEffect(() => {
    const node = element.current;
    const before = previous.current;
    previous.current = win;
    if (!node || win.minimized) return;
    if (!before) void playOpen(node);
    else if (before.minimized) void playRestore(node, win.id);
    else if (before.maximized !== win.maximized) void playResize(node, boundsOf(before));
    // Geometry changes from dragging are applied directly and need no animation.
  }, [win.minimized, win.maximized]);

  function begin(event: PointerEvent<HTMLElement>, edge?: string) {
    if (event.button !== 0 || win.maximized || (event.target as HTMLElement).closest('button')) return;
    const origin = boundsOf(win);
    gesture.current = { startX: event.clientX, startY: event.clientY, origin, edge, current: origin, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }

  function move(event: PointerEvent<HTMLElement>) {
    const state = gesture.current;
    const node = element.current;
    if (!state || !node) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved) {
      if (Math.abs(dx) + Math.abs(dy) < 3) return; // Ignore the jitter of a plain click.
      state.moved = true;
      clearMotion(node);
      node.classList.add('is-moving');
    }
    const next = { ...state.origin };
    if (!state.edge) {
      next.x += dx;
      next.y += dy;
      state.current = constrainDrag(next, viewport);
      node.style.transform = `translate3d(${state.current.x - state.origin.x}px, ${state.current.y - state.origin.y}px, 0)`;
      return;
    }
    const minWidth = Math.min(310, viewport.width);
    const minHeight = Math.min(240, viewport.height);
    if (state.edge.includes('e')) next.width = Math.max(minWidth, Math.min(viewport.width - next.x, next.width + dx));
    if (state.edge.includes('s')) next.height = Math.max(minHeight, Math.min(viewport.height - next.y, next.height + dy));
    if (state.edge.includes('w')) {
      const right = next.x + next.width;
      next.x = Math.max(0, Math.min(right - minWidth, next.x + dx));
      next.width = right - next.x;
    }
    if (state.edge.includes('n')) {
      const bottom = next.y + next.height;
      next.y = Math.max(0, Math.min(bottom - minHeight, next.y + dy));
      next.height = bottom - next.y;
    }
    state.current = next;
    Object.assign(node.style, { left: `${next.x}px`, top: `${next.y}px`, width: `${next.width}px`, height: `${next.height}px` });
  }

  function end() {
    const state = gesture.current;
    const node = element.current;
    gesture.current = null;
    if (!state || !node || !state.moved) return;
    // Commit synchronously, then hand the inline styles back to React's values
    // in the same frame so the window never jumps.
    flushSync(() => dispatch({ type: state.edge ? 'bounds' : 'move', id: win.id, bounds: state.current, viewport }));
    const committed = latest.current;
    node.classList.remove('is-moving');
    Object.assign(node.style, { transform: '', left: `${committed.x}px`, top: `${committed.y}px`, width: `${committed.width}px`, height: `${committed.height}px` });
  }

  const className = [
    'xp-window',
    `app-${win.id.split(':')[0]}`,
    active ? 'is-active' : '',
    win.maximized ? 'is-maximized' : '',
  ].filter(Boolean).join(' ');

  return (
    <section
      ref={element}
      role="dialog"
      aria-label={t(win.title)}
      aria-modal="false"
      className={className}
      data-window-id={win.id}
      hidden={win.minimized}
      style={{ left: win.x, top: win.y, width: win.width, height: win.height, zIndex }}
      onPointerDownCapture={() => { if (!active) dispatch({ type: 'focus', id: win.id }); }}
      onFocusCapture={() => { if (!active) dispatch({ type: 'focus', id: win.id }); }}
    >
      <header
        className="titlebar"
        onPointerDown={event => begin(event)}
        onPointerMove={move}
        onPointerUp={end}
        onLostPointerCapture={end}
        onDoubleClick={event => { if (!(event.target as HTMLElement).closest('button')) onMaximize(win.id); }}
      >
        <Icon name={win.icon} size={16} />
        <h2>{t(win.title)}</h2>
        <div className="window-controls">
          <button className="control-minimize" aria-label={t('Minimize {name}', { name: t(win.title) })} title={t("Minimize")} onClick={() => onMinimize(win.id)}><span /></button>
          <button className={win.maximized ? 'control-restore' : 'control-maximize'} aria-label={t(win.maximized ? 'Restore {name}' : 'Maximize {name}', { name: t(win.title) })} title={win.maximized ? t("Restore Down") : t("Maximize")} onClick={() => onMaximize(win.id)}><span /></button>
          <button className="control-close" aria-label={t('Close {name}', { name: t(win.title) })} title={t("Close")} onClick={() => onClose(win.id)}><span /></button>
        </div>
      </header>
      <div className="window-body">{children}</div>
      {!win.maximized && EDGES.map(edge => (
        <div key={edge} aria-hidden="true" className={`resize-handle resize-${edge}`} onPointerDown={event => begin(event, edge)} onPointerMove={move} onPointerUp={end} onLostPointerCapture={end} />
      ))}
    </section>
  );
}
