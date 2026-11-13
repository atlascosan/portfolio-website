import { createContext, useContext } from 'react';
import type { AppId } from '../data/apps';
import type { Settings, UpdateSettings } from '../lib/settings';

/** What an application window may ask of the desktop around it. */
export type DesktopApi = {
  open: (id: AppId) => void;
  close: (id: AppId) => void;
  /** Shake a window, as an MSN nudge would. */
  nudge: (id: AppId) => void;
  settings: Settings;
  updateSettings: UpdateSettings;
  resetSettings: () => void;
  logOff: () => void;
  turnOff: () => void;
  restart: () => void;
  standBy: () => void;
};

export const DesktopContext = createContext<DesktopApi | null>(null);

export function useDesktop(): DesktopApi {
  const api = useContext(DesktopContext);
  if (!api) throw new Error('useDesktop must be used inside the desktop');
  return api;
}
