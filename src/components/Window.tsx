import { useRef, type Dispatch, type PointerEvent } from 'react';
import type { DesktopWindow, Viewport, WindowAction } from '../lib/windows';
import type { ReactNode } from 'react';
import Icon from './Icon';

type Props = {window: DesktopWindow; viewport: Viewport; active: boolean; zIndex: number; dispatch: Dispatch<WindowAction>; onClose: () => void; children: ReactNode};
export default function Window({window: win, viewport, active, zIndex, dispatch, onClose, children}: Props) {
  const gesture = useRef<{startX: number; startY: number; bounds: DesktopWindow; edge?: string} | null>(null);
  function begin(event: PointerEvent<HTMLElement>, edge?: string) {
    if (event.button !== 0 || win.maximized || (event.target as HTMLElement).closest('button')) return;
    dispatch({type: 'focus', id: win.id});
    gesture.current = {startX: event.clientX, startY: event.clientY, bounds: {...win}, edge};
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  }
  function move(event: PointerEvent<HTMLElement>) {
    const start = gesture.current;
    if (!start) return;
    const dx = event.clientX - start.startX, dy = event.clientY - start.startY;
    const b = {...start.bounds};
    if (!start.edge) { b.x += dx; b.y += dy; }
    else {
      const minW = Math.min(310, viewport.width), minH = Math.min(240, viewport.height);
      if (start.edge.includes('e')) b.width = Math.max(minW, Math.min(viewport.width - b.x, b.width + dx));
      if (start.edge.includes('s')) b.height = Math.max(minH, Math.min(viewport.height - b.y, b.height + dy));
      if (start.edge.includes('w')) {const right = b.x + b.width; b.x = Math.max(0, Math.min(right - minW, b.x + dx)); b.width = right - b.x;}
      if (start.edge.includes('n')) {const bottom = b.y + b.height; b.y = Math.max(0, Math.min(bottom - minH, b.y + dy)); b.height = bottom - b.y;}
    }
    dispatch({type: 'bounds', id: win.id, bounds: b, viewport});
  }
  function end() {gesture.current = null;}
  const style = {left: win.x, top: win.y, width: win.width, height: win.height, zIndex, display: win.minimized ? 'none' : undefined};
  return <section role="dialog" aria-label={win.title} aria-modal="false" className={`xp-window ${active ? 'is-active' : ''} ${win.maximized ? 'is-maximized' : ''} app-${win.id.split(':')[0]}`} style={style} onPointerDownCapture={() => {if (!active) dispatch({type: 'focus', id: win.id});}} onFocusCapture={() => {if (!active) dispatch({type: 'focus', id: win.id});}}>
    <header className="titlebar" onPointerDown={e => begin(e)} onPointerMove={move} onPointerUp={end} onLostPointerCapture={end} onDoubleClick={event => {if (!(event.target as HTMLElement).closest('button')) dispatch({type: 'maximize', id: win.id, viewport});}}>
      <Icon name={win.icon} size={18} /><h2>{win.title}</h2>
      <div className="window-controls">
        <button aria-label={`Minimize ${win.title}`} title="Minimize" onClick={() => dispatch({type: 'minimize', id: win.id})}><span className="min-symbol" /></button>
        <button aria-label={`${win.maximized ? 'Restore' : 'Maximize'} ${win.title}`} title={win.maximized ? 'Restore' : 'Maximize'} onClick={() => dispatch({type: 'maximize', id: win.id, viewport})}><span className={win.maximized ? 'restore-symbol' : 'max-symbol'} /></button>
        <button className="close-control" aria-label={`Close ${win.title}`} title="Close" onClick={onClose}><span className="close-symbol" /></button>
      </div>
    </header>
    <div className="window-body">{children}</div>
    {!win.maximized && ['n','e','s','w','ne','se','sw','nw'].map(edge => <div key={edge} aria-hidden="true" className={`resize-handle resize-${edge}`} onPointerDown={e => begin(e, edge)} onPointerMove={move} onPointerUp={end} onLostPointerCapture={end} />)}
  </section>;
}
