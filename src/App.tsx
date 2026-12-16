import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from './lib/motion';
import { useSettings } from './lib/settings';
import { sound } from './lib/sound';
import { releaseSplash, showSplash } from './lib/startup';
import Desktop from './shell/Desktop';
import SessionScreen, { type Phase } from './shell/SessionScreen';
import Wallpaper from './shell/Wallpaper';
import { LocaleContext } from './lib/i18n';
import { isLocale, type Locale } from './lib/locale';
import { resetChat } from './lib/msn';

const LOCALE_KEY = 'atlas-xp-profile';
/** How long the visitor must be idle before the screen saver starts. */
const SCREENSAVER_AFTER_MS = 5 * 60_000;

function savedProfile(): Locale | null {
  try {
    const saved = sessionStorage.getItem(LOCALE_KEY);
    return isLocale(saved) ? saved : null;
  } catch {
    return null;
  }
}

function clearSavedProfile() {
  try {
    sessionStorage.removeItem(LOCALE_KEY);
  } catch {
    // The selector still works when storage is unavailable.
  }
}

/**
 * The machine around the desktop. It owns one thing: which phase the computer
 * is in — booting, welcoming, logged on, logged off, shutting down, off or
 * asleep — and moves between them.
 */
export default function App() {
  const [settings, updateSettings, resetSettings] = useSettings();
  const [phase, setPhase] = useState<Phase>('booting');
  const [profile, setProfile] = useState(savedProfile);
  const locale = profile ?? 'en';
  const [wallpaperReady, setWallpaperReady] = useState(false);
  const [covered, setCovered] = useState(false);
  /** Each log-on is a fresh session with a clean desktop. */
  const [session, setSession] = useState(0);
  const [restarting, setRestarting] = useState(false);
  const firstBoot = useRef(true);

  // Module-level engines read these flags directly; keep them current during render
  // so the very first animation or cue of a new setting already honours it.
  motion.reduced = settings.reducedMotion;
  sound.setEnabled(settings.sound);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = locale === 'tr' ? 'Atlas Deha Coşan | Masaüstüm' : 'Atlas Deha Coşan | My Desktop';
  }, [locale]);

  // A new session, restart or power-on asks which profile to use.
  useEffect(() => {
    if (phase !== 'booting' || !wallpaperReady) return;
    const quick = firstBoot.current && profile !== null;
    return releaseSplash({
      minimumMs: quick ? 450 : firstBoot.current ? 1100 : 1900,
      reducedMotion: settings.reducedMotion,
      onReleased: () => {
        firstBoot.current = false;
        setPhase(quick ? 'desktop' : 'login');
      },
    });
  }, [phase, wallpaperReady, settings.reducedMotion, profile]);

  // welcome → desktop, after a beat or on any key or click
  useEffect(() => {
    if (phase !== 'welcome') return;
    const enter = () => setPhase('desktop');
    const timer = window.setTimeout(enter, settings.reducedMotion ? 700 : 1500);
    window.addEventListener('pointerdown', enter);
    window.addEventListener('keydown', enter);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', enter);
      window.removeEventListener('keydown', enter);
    };
  }, [phase, settings.reducedMotion]);

  // shutdown → off, or back through the boot splash when restarting
  useEffect(() => {
    if (phase !== 'shutdown') return;
    const timer = window.setTimeout(() => {
      setSession(current => current + 1);
      if (restarting) {
        showSplash();
        setPhase('booting');
      } else {
        setPhase('off');
      }
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [phase, restarting]);

  useEffect(() => {
    if (phase !== 'desktop') return;
    try {
      sessionStorage.setItem(LOCALE_KEY, locale);
    } catch {
      // Without storage every load simply plays the full welcome.
    }
  }, [phase, locale]);

  // Screen saver after a long idle spell — never while motion is reduced.
  useEffect(() => {
    if (phase !== 'desktop' || settings.reducedMotion) return;
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const events = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    for (const name of events) window.addEventListener(name, touch, { passive: true });
    const timer = window.setInterval(() => {
      if (!document.hidden && Date.now() - last > SCREENSAVER_AFTER_MS) setPhase('standby');
    }, 15_000);
    return () => {
      for (const name of events) window.removeEventListener(name, touch);
      window.clearInterval(timer);
    };
  }, [phase, settings.reducedMotion]);

  const logOff = useCallback(() => {
    sound.play('shutdown');
    clearSavedProfile();
    resetChat();
    setSession(current => current + 1);
    setPhase('login');
  }, []);

  const logOn = useCallback((selected: Locale) => {
    resetChat();
    setProfile(selected);
    sound.play('logon');
    setPhase('welcome');
  }, []);

  const turnOff = useCallback(() => {
    sound.play('shutdown');
    clearSavedProfile();
    setRestarting(false);
    setPhase('shutdown');
  }, []);

  const restart = useCallback(() => {
    sound.play('shutdown');
    clearSavedProfile();
    setRestarting(true);
    setPhase('shutdown');
  }, []);

  const powerOn = useCallback(() => {
    showSplash();
    setPhase('booting');
  }, []);

  const standBy = useCallback(() => setPhase('standby'), []);
  const wake = useCallback(() => setPhase('desktop'), []);
  const markReady = useCallback(() => setWallpaperReady(true), []);

  const desktopVisible = phase === 'desktop' || phase === 'welcome';

  return (
    <LocaleContext.Provider value={locale}>
    <div className={`computer ${settings.reducedMotion ? 'reduce-motion' : ''}`} data-phase={phase}>
      <Wallpaper
        mode={settings.wallpaper}
        animated={!settings.reducedMotion}
        running={desktopVisible && !covered}
        onReady={markReady}
      />
      <Desktop
        key={`${session}:${locale}`}
        live={phase === 'desktop'}
        settings={settings}
        updateSettings={updateSettings}
        resetSettings={resetSettings}
        onLogOff={logOff}
        onTurnOff={turnOff}
        onRestart={restart}
        onStandBy={standBy}
        onCoveredChange={setCovered}
      />
      <SessionScreen phase={phase} restarting={restarting} onLogOn={logOn} onTurnOff={turnOff} onPowerOn={powerOn} onWake={wake} />
      {settings.crt && <div className="crt" aria-hidden="true"><i className="crt-roll" /></div>}
    </div>
    </LocaleContext.Provider>
  );
}
