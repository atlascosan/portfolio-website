/**
 * Window motion, built on the Web Animations API.
 *
 * Every helper animates only `transform` and `opacity`, so the work stays on
 * the compositor. With reduced motion on, each one resolves immediately and
 * the caller's state change simply takes effect.
 */

type Rect = { x: number; y: number; width: number; height: number };

const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_IN = 'cubic-bezier(0.5, 0, 0.9, 0.4)';
const EASE_IN_OUT = 'cubic-bezier(0.45, 0, 0.2, 1)';

export const motion = {
  /** Set from Display Properties and the system preference. */
  reduced: false,
};

function run(element: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions): Promise<void> {
  if (typeof element.animate !== 'function') return Promise.resolve();
  // Always drop a held animation first, even if motion was switched off since.
  for (const active of element.getAnimations()) active.cancel();
  if (motion.reduced) return Promise.resolve();
  const animation = element.animate(keyframes, { fill: 'none', ...options });
  // Animations stand still in a background tab; never let one hold up the
  // state change that is waiting on it.
  const limit = new Promise<void>(resolve => window.setTimeout(resolve, Number(options.duration ?? 0) + 120));
  return Promise.race([animation.finished.then(() => undefined, () => undefined), limit]);
}

function rectOf(element: Element | null): Rect | null {
  if (!element) return null;
  const { left, top, width, height } = element.getBoundingClientRect();
  return width && height ? { x: left, y: top, width, height } : null;
}

/** The taskbar button that represents a window, if it is on screen. */
export function taskButtonRect(id: string): Rect | null {
  return rectOf(document.querySelector(`[data-task-id="${CSS.escape(id)}"]`));
}

/** Transform that makes a window at `from` appear to occupy `to`. */
function towards(from: Rect, to: Rect): string {
  const scaleX = Math.max(0.02, to.width / from.width);
  const scaleY = Math.max(0.02, to.height / from.height);
  return `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${scaleX}, ${scaleY})`;
}

export function playOpen(element: HTMLElement): Promise<void> {
  return run(element, [
    { opacity: 0, transform: 'translateY(10px) scale(0.955)' },
    { opacity: 1, transform: 'none' },
  ], { duration: 240, easing: EASE_OUT });
}

export function playClose(element: HTMLElement): Promise<void> {
  return run(element, [
    { opacity: 1, transform: 'none' },
    { opacity: 0, transform: 'translateY(6px) scale(0.97)' },
  ], { duration: 130, easing: EASE_IN, fill: 'forwards' });
}

/** Shrink a window into its taskbar button. */
export function playMinimize(element: HTMLElement, id: string): Promise<void> {
  const from = rectOf(element);
  const to = taskButtonRect(id);
  if (!from || !to) return Promise.resolve();
  return run(element, [
    { opacity: 1, transform: 'none', transformOrigin: '0 0' },
    { opacity: 0.15, transform: towards(from, to), transformOrigin: '0 0' },
  ], { duration: 230, easing: EASE_IN_OUT, fill: 'forwards' });
}

/** Grow a window back out of its taskbar button. */
export function playRestore(element: HTMLElement, id: string): Promise<void> {
  const to = rectOf(element);
  const from = taskButtonRect(id);
  if (!from || !to) return playOpen(element);
  return run(element, [
    { opacity: 0.15, transform: towards(to, from), transformOrigin: '0 0' },
    { opacity: 1, transform: 'none', transformOrigin: '0 0' },
  ], { duration: 250, easing: EASE_OUT });
}

/** FLIP between two layouts of the same window, e.g. maximise and restore. */
export function playResize(element: HTMLElement, previous: Rect): Promise<void> {
  const current = rectOf(element);
  if (!current) return Promise.resolve();
  return run(element, [
    { transform: towards(current, previous), transformOrigin: '0 0' },
    { transform: 'none', transformOrigin: '0 0' },
  ], { duration: 220, easing: EASE_OUT });
}

/** The MSN "nudge": a short, decaying shake. */
export function playNudge(element: HTMLElement): Promise<void> {
  const frames: Keyframe[] = [];
  const steps = 14;
  for (let i = 0; i <= steps; i += 1) {
    const decay = 1 - i / steps;
    const x = (i % 2 === 0 ? -1 : 1) * 9 * decay;
    const y = (i % 3 === 0 ? 1 : -1) * 5 * decay;
    frames.push({ transform: i === steps ? 'none' : `translate(${x}px, ${y}px)` });
  }
  return run(element, frames, { duration: 520, easing: 'linear' });
}

/** Clear any finished-but-held animation so React's own styles apply again. */
export function clearMotion(element: HTMLElement) {
  for (const active of element.getAnimations()) active.cancel();
}
