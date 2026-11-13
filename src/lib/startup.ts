/**
 * The boot splash is plain HTML and CSS inside index.html, so it paints before
 * any script has loaded. This module only decides when to lift it — and puts
 * it back for a restart.
 */

const SPLASH_CLASS = 'xp-starting';
const REDUCED_CLASS = 'xp-splash-reduced-motion';
const START_MARK = 'atlas-splash-start';
/** A slow font must not hold an otherwise working desktop hostage. */
const FONT_DEADLINE_MS = 2000;

function splashStartedAt(): number {
  const marks = performance.getEntriesByName(START_MARK);
  return marks.length ? marks[marks.length - 1].startTime : performance.now();
}

/** Cover the page with the boot splash again (used by Restart and power-on). */
export function showSplash() {
  performance.mark(START_MARK);
  document.documentElement.classList.add(SPLASH_CLASS);
}

/**
 * Lift the splash once fonts are ready and it has been visible for at least
 * `minimumMs`. Returns a cancel function for effect clean-up.
 */
export function releaseSplash(options: { minimumMs: number; reducedMotion: boolean; onReleased: () => void }): () => void {
  const root = document.documentElement;
  if (!root.classList.contains(SPLASH_CLASS)) {
    options.onReleased();
    return () => {};
  }
  root.classList.toggle(REDUCED_CLASS, options.reducedMotion);
  let cancelled = false;
  let delay = 0;
  let deadline = 0;
  const fontDeadline = new Promise<void>(resolve => { deadline = window.setTimeout(resolve, FONT_DEADLINE_MS); });
  void Promise.race([document.fonts.ready, fontDeadline]).then(() => {
    if (cancelled) return;
    window.clearTimeout(deadline);
    const remaining = Math.max(0, options.minimumMs - (performance.now() - splashStartedAt()));
    // A timer, not an animation frame: frames stop in background tabs, and a
    // desktop opened in one should be ready by the time it is looked at.
    delay = window.setTimeout(() => {
      if (cancelled) return;
      root.classList.remove(SPLASH_CLASS, REDUCED_CLASS);
      performance.mark('atlas-desktop-visible');
      options.onReleased();
    }, remaining);
  });
  return () => {
    cancelled = true;
    window.clearTimeout(delay);
    window.clearTimeout(deadline);
  };
}
