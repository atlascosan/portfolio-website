import { desktopConfig } from '../data/desktop';

/** Release the initial HTML splash once the desktop is mounted and ready to paint. */
export function prepareDesktopSplash(reducedMotion: boolean) {
  if (!document.getElementById('xp-splash')) return () => {};
  document.documentElement.classList.toggle('xp-splash-reduced-motion', reducedMotion);
  const started = performance.getEntriesByName('atlas-splash-start')[0]?.startTime ?? performance.now();
  let cancelled = false;
  let delay = 0;
  let deadline = 0;
  let frame = 0;
  const wallpaper = new Image();
  const wallpaperReady = new Promise<void>(resolve => {
    wallpaper.onload = wallpaper.onerror = () => resolve();
    wallpaper.src = desktopConfig.wallpaper;
  });
  // Keep a slow image/font request from holding an otherwise working desktop.
  const warmupDeadline = new Promise<void>(resolve => {deadline = window.setTimeout(resolve, 2000);});
  void Promise.race([Promise.all([wallpaperReady, document.fonts.ready]), warmupDeadline]).then(() => {
    if (cancelled) return;
    window.clearTimeout(deadline);
    delay = window.setTimeout(() => {
      frame = requestAnimationFrame(() => {
        if (cancelled) return;
        document.documentElement.classList.remove('xp-starting', 'xp-splash-reduced-motion');
        document.getElementById('xp-splash')?.remove();
        performance.mark('atlas-desktop-visible');
      });
    }, Math.max(0, 1000 - (performance.now() - started)));
  });
  return () => {
    cancelled = true;
    window.clearTimeout(delay); window.clearTimeout(deadline); cancelAnimationFrame(frame);
    wallpaper.onload = wallpaper.onerror = null;
  };
}
