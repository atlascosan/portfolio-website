import { apps, type AppId } from '../data/apps';
import { projects } from '../data/portfolio';

export type Viewport = { width: number; height: number };
export type Bounds = { x: number; y: number; width: number; height: number };
export type DesktopWindow = Bounds & { id: AppId; title: string; icon: string; minimized: boolean; maximized: boolean; restoreBounds?: Bounds };
export type WindowAction =
  | { type: 'open'; id: AppId; viewport: Viewport }
  | { type: 'close' | 'focus' | 'minimize'; id: AppId }
  | { type: 'maximize'; id: AppId; viewport: Viewport }
  | { type: 'bounds'; id: AppId; bounds: Bounds; viewport: Viewport }
  | { type: 'viewport'; viewport: Viewport };

export function clampBounds(bounds: Bounds, viewport: Viewport): Bounds {
  const width = Math.min(Math.max(300, bounds.width), viewport.width);
  const height = Math.min(Math.max(220, bounds.height), viewport.height);
  return { width, height, x: Math.max(0, Math.min(bounds.x, viewport.width - width)), y: Math.max(0, Math.min(bounds.y, viewport.height - height)) };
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
  const mobile = viewport.width < 640;
  const width = mobile ? viewport.width - 16 : Math.min(definition.width, viewport.width - 160);
  const height = mobile ? (id === 'mail' ? Math.min(470, viewport.height * .59) : viewport.height - 24) : Math.min(definition.height, viewport.height - 86);
  const x = mobile ? 8 : id === 'mail' ? Math.max(180, (viewport.width - width) * .57) : Math.max(148, (viewport.width - width) / 2 + index * 18);
  const y = mobile ? (id === 'mail' ? viewport.height - height - 12 : 12) : id === 'mail' ? Math.max(66, viewport.height * .16) : Math.max(34, (viewport.height - height) / 2 + index * 14);
  return { id, ...definition, ...clampBounds({x, y, width, height}, viewport), minimized: false, maximized: false };
}

export function windowReducer(state: DesktopWindow[], action: WindowAction): DesktopWindow[] {
  if (action.type === 'viewport') return state.map(w => ({ ...w, ...(w.maximized ? {x: 0, y: 0, ...action.viewport} : clampBounds(w, action.viewport)) }));
  if (action.type === 'close') return state.filter(w => w.id !== action.id);
  if (action.type === 'open') {
    const existing = state.find(w => w.id === action.id);
    return [...state.filter(w => w.id !== action.id), existing ? {...existing, minimized: false} : initialWindow(action.id, action.viewport, state.length % 5)];
  }
  if (action.type === 'focus') {
    const existing = state.find(w => w.id === action.id);
    return existing ? [...state.filter(w => w.id !== action.id), {...existing, minimized: false}] : state;
  }
  return state.map(w => {
    if (w.id !== action.id) return w;
    if (action.type === 'minimize') return {...w, minimized: true};
    if (action.type === 'bounds') return w.maximized ? w : {...w, ...clampBounds(action.bounds, action.viewport)};
    if (action.type === 'maximize') {
      if (w.maximized) return {...w, ...clampBounds(w.restoreBounds ?? w, action.viewport), maximized: false, restoreBounds: undefined};
      return {...w, restoreBounds: {x: w.x, y: w.y, width: w.width, height: w.height}, x: 0, y: 0, ...action.viewport, maximized: true};
    }
    return w;
  });
}

export function projectFromHash(hash: string): AppId | null {
  const match = /^#projects\/([a-z-]+)$/.exec(hash);
  return match && projects.some(p => p.id === match[1]) ? `project:${match[1]}` : null;
}
