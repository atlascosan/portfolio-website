import { useCallback, useEffect, useState } from 'react';
import { isWallpaperMode, type WallpaperMode } from './sky';

export type Settings = {
  /** Skip window, boot and wallpaper animation. Defaults to the system preference. */
  reducedMotion: boolean;
  /** Interface sounds. Off until the visitor asks for them. */
  sound: boolean;
  wallpaper: WallpaperMode;
  /** Scan lines, glass and vignette over the whole screen, like an old CRT monitor. */
  crt: boolean;
};

const STORAGE_KEY = 'atlas-xp-settings';

function systemPrefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function defaultSettings(): Settings {
  return { reducedMotion: systemPrefersReducedMotion(), sound: false, wallpaper: 'auto', crt: true };
}

/** Accept only known keys with the right types; anything else falls back to the default. */
export function parseSettings(raw: string | null, fallback: Settings): Settings {
  if (!raw) return fallback;
  try {
    const saved: unknown = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return fallback;
    const record = saved as Record<string, unknown>;
    return {
      reducedMotion: typeof record.reducedMotion === 'boolean' ? record.reducedMotion : fallback.reducedMotion,
      sound: typeof record.sound === 'boolean' ? record.sound : fallback.sound,
      wallpaper: isWallpaperMode(record.wallpaper) ? record.wallpaper : fallback.wallpaper,
      crt: typeof record.crt === 'boolean' ? record.crt : fallback.crt,
    };
  } catch {
    return fallback;
  }
}

function load(): Settings {
  const fallback = defaultSettings();
  try {
    return parseSettings(localStorage.getItem(STORAGE_KEY), fallback);
  } catch {
    return fallback; // Storage can be blocked entirely in private browsing.
  }
}

export type UpdateSettings = (patch: Partial<Settings>) => void;

/** Desktop preferences, persisted on this device only. */
export function useSettings(): [Settings, UpdateSettings, () => void] {
  const [settings, setSettings] = useState(load);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Preferences simply last for this visit when storage is unavailable.
    }
  }, [settings]);
  const update = useCallback<UpdateSettings>(patch => setSettings(current => ({ ...current, ...patch })), []);
  const reset = useCallback(() => setSettings(defaultSettings()), []);
  return [settings, update, reset];
}
