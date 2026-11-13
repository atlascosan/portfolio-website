import { memo, useEffect, useRef, useState } from 'react';
import { desktopConfig } from '../data/desktop';
import { paletteFor, type WallpaperMode } from '../lib/sky';
import { BlissRenderer } from './wallpaper/renderer';

type Props = {
  mode: WallpaperMode;
  /** Animate clouds, lighting changes and pointer parallax. */
  animated: boolean;
  /** Keep drawing frames; false while the desktop is covered or powered down. */
  running: boolean;
  /** Called once, when the first frame (or the fallback photo) is on screen. */
  onReady: () => void;
};

/**
 * The desktop background. Draws the live Bliss scene on a canvas and falls
 * back to the original photograph when WebGL is unavailable or when the
 * visitor chooses it in Display Properties.
 */
function Wallpaper({ mode, animated, running, onReady }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<BlissRenderer | null>(null);
  const ready = useRef(onReady);
  const [unsupported, setUnsupported] = useState(false);
  const photo = mode === 'photo' || unsupported;
  ready.current = onReady;

  useEffect(() => {
    if (photo || !canvas.current) return;
    const instance = new BlissRenderer(canvas.current, paletteFor(mode, new Date()), {
      onFirstFrame: () => ready.current(),
      onFailure: () => setUnsupported(true),
    });
    renderer.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(canvas.current);
    return () => {
      observer.disconnect();
      instance.dispose();
      renderer.current = null;
    };
    // The renderer is created once per canvas; later mode changes are eased in below.
  }, [photo]);

  useEffect(() => {
    if (photo) return;
    renderer.current?.setPalette(paletteFor(mode, new Date()));
    if (mode !== 'auto') return;
    // Follow the visitor's clock: the light moves a little every minute.
    const timer = window.setInterval(() => renderer.current?.setPalette(paletteFor('auto', new Date())), 60_000);
    return () => window.clearInterval(timer);
  }, [mode, photo]);

  useEffect(() => {
    renderer.current?.setAnimated(animated);
    renderer.current?.setRunning(running);
  }, [animated, running, photo]);

  useEffect(() => {
    if (photo || !animated || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    function track(event: PointerEvent) {
      renderer.current?.setPointer((event.clientX / window.innerWidth) * 2 - 1, 1 - (event.clientY / window.innerHeight) * 2);
    }
    window.addEventListener('pointermove', track, { passive: true });
    return () => window.removeEventListener('pointermove', track);
  }, [animated, photo]);

  useEffect(() => {
    if (!photo) return;
    const image = new Image();
    image.onload = image.onerror = () => ready.current();
    image.src = desktopConfig.wallpaper;
    return () => {
      image.onload = image.onerror = null;
    };
  }, [photo]);

  if (photo) return <div className="wallpaper wallpaper-photo" style={{ backgroundImage: `url(${desktopConfig.wallpaper})` }} aria-hidden="true" />;
  return <canvas ref={canvas} className="wallpaper" aria-hidden="true" />;
}

export default memo(Wallpaper);
