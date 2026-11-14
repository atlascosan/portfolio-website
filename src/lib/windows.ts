import { apps, type AppId } from '../data/apps';
import { projects } from '../data/portfolio';

export type Viewport = { width: number; height: number };
export type Bounds = { x: number; y: number; width: number; height: number };
export type DesktopWindow = Bounds & {
  id: AppId;
  title: string;
  icon: string;
  minimized: boolean;
  maximized: boolean;
  restoreBounds?: Bounds;
};

export type WindowAction =
  | { type: 'open'; id: AppId; viewport: Viewport }
  | { type: 'close' | 'focus' | 'minimize'; id: AppId }
  | { type: 'maximize'; id: AppId; viewport: Viewport }
  | { type: 'bounds'; id: AppId; bounds: Bounds; viewport: Viewport }
  | { type: 'move'; id: AppId; bounds: Bounds; viewport: Viewport }
  | { type: 'viewport'; viewport: Viewport }
  | { type: 'minimize-all' }
  | { type: 'reset' };

/** Phones get near-full-screen windows instead of free-floating ones. */
export const MOBILE_BREAKPOINT = 640;
/** How much of a dragged window must stay reachable on screen. */
const GRAB_MARGIN = 72;
const TITLEBAR_HEIGHT = 30;

/** Fit a window entirely inside the viewport, shrinking it if it cannot fit. */
export function clampBounds(bounds: Bounds, viewport: Viewport): Bounds {
  const width = Math.min(Math.max(300, bounds.width), viewport.width);
  const height = Math.min(Math.max(220, bounds.height), viewport.height);
  return {
    width,
    height,
    x: Math.max(0, Math.min(bounds.x, viewport.width - width)),
    y: Math.max(0, Math.min(bounds.y, viewport.height - height)),
  };
}

/**
 * Looser rule for dragging: a window may hang off the left, right and bottom
 * edges, as it could on XP, as long as its title bar can still be grabbed.
 */
export function constrainDrag(bounds: Bounds, viewport: Viewport): Bounds {
  return {
    ...bounds,
    x: Math.max(GRAB_MARGIN - bounds.width, Math.min(bounds.x, viewport.width - GRAB_MARGIN)),
    y: Math.max(0, Math.min(bounds.y, viewport.height - TITLEBAR_HEIGHT)),
  };
}

export function appDefinition(id: AppId) {
  if (id.startsWith('project:')) {
    const project = projects.find(p => p.id === id.slice(8));
    return { title: project?.title ?? 'My Projects', icon: 'folder', width: 820, height: 600 };
  }
  return apps[id] ?? apps.projects;
}

export function initialWindow(id: AppId, viewport: Viewport, index = 0): DesktopWindow {
  const definition = appDefinition(id);
  const mobile = viewport.width < MOBILE_BREAKPOINT;
  const isMail = id === 'mail';
  const width = mobile ? viewport.width - 16 : Math.min(definition.width, viewport.width - 160);
  const height = mobile
    ? (isMail ? Math.min(470, viewport.height * 0.59) : viewport.height - 24)
    : Math.min(definition.height, viewport.height - 86);
  // The welcome mail sits right of centre so the desktop icons stay visible;
  // later windows cascade from the middle.
  // Conversations pop up in the bottom-right corner, as MSN's did.
  if (id === 'chat' && !mobile) {
    return { id, ...definition, ...clampBounds({ x: viewport.width - width - 18, y: viewport.height - height - 12, width, height }, viewport), minimized: false, maximized: false };
  }
  const x = mobile ? 8 : isMail ? Math.max(180, (viewport.width - width) * 0.57) : Math.max(148, (viewport.width - width) / 2 + index * 18);
  const y = mobile
    ? (isMail ? viewport.height - height - 12 : 12)
    : isMail ? Math.max(66, viewport.height * 0.16) : Math.max(34, (viewport.height - height) / 2 + index * 14);
  return { id, ...definition, ...clampBounds({ x, y, width, height }, viewport), minimized: false, maximized: false };
}

/** Windows are kept in stacking order: the last one is on top. */
export function windowReducer(state: DesktopWindow[], action: WindowAction): DesktopWindow[] {
  switch (action.type) {
    case 'reset':
      return [];
    case 'minimize-all':
      return state.map(w => (w.minimized ? w : { ...w, minimized: true }));
    case 'viewport':
      return state.map(w => ({ ...w, ...(w.maximized ? { x: 0, y: 0, ...action.viewport } : clampBounds(w, action.viewport)) }));
    case 'close':
      return state.filter(w => w.id !== action.id);
    case 'open': {
      const existing = state.find(w => w.id === action.id);
      const opened = existing ? { ...existing, minimized: false } : initialWindow(action.id, action.viewport, state.length % 5);
      return [...state.filter(w => w.id !== action.id), opened];
    }
    case 'focus': {
      const existing = state.find(w => w.id === action.id);
      if (!existing) return state;
      // Focusing the window that is already on top must not allocate a new array.
      if (state[state.length - 1] === existing && !existing.minimized) return state;
      return [...state.filter(w => w.id !== action.id), { ...existing, minimized: false }];
    }
    default:
      return state.map(w => {
        if (w.id !== action.id) return w;
        if (action.type === 'minimize') return { ...w, minimized: true };
        if (action.type === 'bounds') return w.maximized ? w : { ...w, ...clampBounds(action.bounds, action.viewport) };
        if (action.type === 'move') return w.maximized ? w : { ...w, ...constrainDrag(action.bounds, action.viewport) };
        if (action.type !== 'maximize') return w;
        if (w.maximized) return { ...w, ...clampBounds(w.restoreBounds ?? w, action.viewport), maximized: false, restoreBounds: undefined };
        return { ...w, restoreBounds: { x: w.x, y: w.y, width: w.width, height: w.height }, x: 0, y: 0, ...action.viewport, maximized: true };
      });
  }
}

/** The topmost window that is not minimised, if any. */
export function activeWindow(state: DesktopWindow[]): DesktopWindow | undefined {
  for (let i = state.length - 1; i >= 0; i -= 1) if (!state[i].minimized) return state[i];
  return undefined;
}

export function projectFromHash(hash: string): AppId | null {
  const match = /^#projects\/([a-z-]+)$/.exec(hash);
  return match && projects.some(p => p.id === match[1]) ? `project:${match[1]}` : null;
}
