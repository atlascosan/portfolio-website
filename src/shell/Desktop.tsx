import { useLocale } from '../lib/i18n';
import {
  lazy, memo, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState,
  type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent,
} from 'react';
import { allShortcuts, desktopApps, desktopGames, type AppId } from '../data/apps';
import { site } from '../data/portfolio';
import { usePortfolio } from '../data/localizedPortfolio';
import { activeWindow, MOBILE_BREAKPOINT, projectFromHash, windowReducer, type Viewport } from '../lib/windows';
import { playClose, playMinimize, playNudge } from '../lib/motion';
import { hourOf, phaseAt, WALLPAPER_MODES, type SkyPhase, type WallpaperMode } from '../lib/sky';
import { sound } from '../lib/sound';
import type { Settings, UpdateSettings } from '../lib/settings';
import Window from '../components/Window';
import Icon, { iconUrl } from '../components/Icon';
import Mailbox from '../apps/Mailbox';
import Messenger from '../apps/Messenger';
import Terminal from '../apps/Terminal';
import DisplayProperties from '../apps/DisplayProperties';
import SystemProperties from '../apps/SystemProperties';
import { Education, Experience, ProjectDetail, Projects } from '../apps/ContentViews';
import Explorer from '../apps/Explorer';
import Balloon from './Balloon';
import ContextMenu, { type MenuItem } from './ContextMenu';
import PowerDialog from './PowerDialog';
import StartMenu from './StartMenu';
import Taskbar from './Taskbar';
import { DesktopContext, type DesktopApi } from './context';

// The PDF reader and the game are only fetched when their windows first open.
const CV = lazy(() => import('../apps/CV'));
const Minesweeper = lazy(() => import('../apps/Minesweeper'));
const Solitaire = lazy(() => import('../apps/Solitaire'));
const Chess = lazy(() => import('../apps/Chess'));
const Chat = lazy(() => import('../apps/Chat'));
const Doom = lazy(() => import('../apps/Doom'));

type Props = {
  /** True while the visitor is logged on and nothing covers the desktop. */
  live: boolean;
  settings: Settings;
  updateSettings: UpdateSettings;
  resetSettings: () => void;
  onLogOff: () => void;
  onTurnOff: () => void;
  onRestart: () => void;
  onStandBy: () => void;
  /** Reports whether a maximised window hides the wallpaper entirely. */
  onCoveredChange: (covered: boolean) => void;
};

type Marquee = { originX: number; originY: number; x: number; y: number; active: boolean };
type MenuState = { x: number; y: number; icon?: AppId };
type Notice = 'welcome' | 'help' | 'chat' | null;

const TIP_SEEN_KEY = 'atlas-xp-tip-seen';
const CHAT_POPPED_KEY = 'atlas-xp-chat-popped';
/** atlascosan26 "signs in" and opens a conversation this long after the desktop appears. */
const CHAT_POP_MS = 7_000;

const HILL_WEATHER: Record<SkyPhase, string> = {
  night: 'so it is night on the hill too',
  dawn: 'so the sun is just coming up over the hill',
  day: 'so the hill is in full daylight',
  golden: 'so it is golden hour on the hill',
  dusk: 'so dusk is settling over the hill',
};

function measure(): Viewport {
  const taskbar = window.innerWidth < MOBILE_BREAKPOINT ? 44 : 30;
  return { width: window.innerWidth, height: Math.max(180, window.innerHeight - taskbar) };
}

function windowNode(id: AppId): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-window-id="${CSS.escape(id)}"]`);
}

function opensOnSingleTap(): boolean {
  return window.innerWidth < MOBILE_BREAKPOINT || matchMedia('(pointer: coarse)').matches;
}

/** The inside of a window. Memoised so desktop-level renders never reach app state. */
const AppContent = memo(function AppContent({ id }: { id: AppId }) {
  const { t } = useLocale();
  const { projects } = usePortfolio();
  if (id === 'mail') return <Mailbox />;
  if (id === 'msn') return <Messenger />;
  if (id === 'terminal') return <Terminal />;
  if (id === 'minesweeper') return <Minesweeper />;
  if (id === 'solitaire') return <Solitaire />;
  if (id === 'chess') return <Chess />;
  if (id === 'chat') return <Chat />;
  if (id === 'doom') return <Doom />;
  if (id === 'cv') return <CV />;
  if (id === 'settings') return <DisplayProperties />;
  if (id === 'skills') return <SystemProperties />;
  if (id.startsWith('project:')) {
    const project = projects.find(p => p.id === id.slice(8));
    if (!project) return null;
    return <Explorer windowId={id} title={project.shortTitle} path={`${t('My Projects')}\\${project.shortTitle}`} status={t('Case study')} project={project}><ProjectDetail project={project} /></Explorer>;
  }
  if (id === 'projects') return <Explorer windowId={id} title={t('My Projects')} path={t('My Projects')} status={t('{count} objects', { count: projects.length })}><Projects /></Explorer>;
  if (id === 'experience') return <Explorer windowId={id} title={t('Experience')} path={t('Experience')} status={t('4 objects')}><Experience /></Explorer>;
  return <Explorer windowId={id} title={t('Education & Training')} path={t('Education & Training')} status={t('4 objects')}><Education /></Explorer>;
});

export default function Desktop({ live, settings, updateSettings, resetSettings, onLogOff, onTurnOff, onRestart, onStandBy, onCoveredChange }: Props) {
  const { t, locale } = useLocale();
  const { profile } = usePortfolio();
  const [viewport, setViewport] = useState(measure);
  const [windows, dispatch] = useReducer(windowReducer, []);
  const [order, setOrder] = useState<AppId[]>([]);
  const [selected, setSelected] = useState<AppId[]>([]);
  const [startOpen, setStartOpen] = useState(false);
  const [power, setPower] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const [marquee, setMarquee] = useState<Marquee | null>(null);
  const [started, setStarted] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  const activeId = activeWindow(windows)?.id;
  const covered = windows.some(win => win.maximized && !win.minimized);

  // ---- Window actions -------------------------------------------------------

  const open = useCallback((id: AppId) => {
    dispatch({ type: 'open', id, viewport: measure() });
    setOrder(current => (current.includes(id) ? current : [...current, id]));
    setStartOpen(false);
    sound.play('open');
    if (id.startsWith('project:')) {
      const hash = `#projects/${id.slice(8)}`;
      if (location.hash !== hash) history.pushState(null, '', hash);
    }
  }, []);

  const close = useCallback((id: AppId) => {
    const finish = () => {
      dispatch({ type: 'close', id });
      setOrder(current => current.filter(entry => entry !== id));
      if (id.startsWith('project:') && location.hash === `#projects/${id.slice(8)}`) {
        history.replaceState(null, '', location.pathname + location.search);
      }
    };
    const node = windowNode(id);
    sound.play('close');
    if (node && !node.hidden) void playClose(node).then(finish);
    else finish();
  }, []);

  const minimize = useCallback((id: AppId) => {
    const node = windowNode(id);
    sound.play('minimize');
    const finish = () => dispatch({ type: 'minimize', id });
    if (node && !node.hidden) void playMinimize(node, id).then(finish);
    else finish();
  }, []);

  const maximize = useCallback((id: AppId) => {
    sound.play('maximize');
    dispatch({ type: 'maximize', id, viewport: measure() });
  }, []);

  const nudge = useCallback((id: AppId) => {
    const node = windowNode(id);
    sound.play('nudge');
    if (node) void playNudge(node);
  }, []);

  const pressTask = useCallback((id: AppId) => {
    const win = windows.find(entry => entry.id === id);
    if (!win) return;
    if (activeId === id && !win.minimized) {
      minimize(id);
      return;
    }
    if (win.minimized) sound.play('restore');
    dispatch({ type: 'focus', id });
  }, [windows, activeId, minimize]);

  const showDesktop = useCallback(() => {
    sound.play('minimize');
    dispatch({ type: 'minimize-all' });
    setStartOpen(false);
  }, []);

  const toggleSound = useCallback(() => {
    const next = !settings.sound;
    updateSettings({ sound: next });
    // Enable the engine before the confirmation chime, not after the re-render.
    sound.setEnabled(next);
    if (next) sound.play('balloon');
  }, [settings.sound, updateSettings]);

  const toggleStart = useCallback(() => {
    sound.play('menu');
    setStartOpen(current => !current);
  }, []);

  // ---- Session --------------------------------------------------------------

  useEffect(() => {
    if (live && !started) setStarted(true);
  }, [live, started]);

  // First arrival on the desktop: chime, open the first window, offer a tip.
  useEffect(() => {
    if (!started) return;
    sound.play('startup');
    const first = window.setTimeout(() => open(projectFromHash(location.hash) ?? 'mail'), 380);
    let seen = false;
    try {
      seen = sessionStorage.getItem(TIP_SEEN_KEY) === '1';
    } catch {
      // Without storage the tip simply shows on every visit.
    }
    const tip = seen ? 0 : window.setTimeout(() => {
      setNotice('welcome');
      sound.play('balloon');
      try {
        sessionStorage.setItem(TIP_SEEN_KEY, '1');
      } catch {
        // See above.
      }
    }, 2800);
    // A few seconds later atlascosan26 comes online and says hi, once per visit.
    let popped = false;
    try {
      popped = sessionStorage.getItem(CHAT_POPPED_KEY) === '1';
    } catch {
      // Without storage he says hi on every visit.
    }
    const chat = popped ? 0 : window.setTimeout(() => {
      try {
        sessionStorage.setItem(CHAT_POPPED_KEY, '1');
      } catch {
        // See above.
      }
      sound.play('online');
      // On a phone a window would cover everything, so he waits in a notification instead.
      if (window.innerWidth < MOBILE_BREAKPOINT) setNotice('chat');
      else {
        // The welcome tip would sit on top of the conversation's input box.
        setNotice(current => (current === 'welcome' ? null : current));
        open('chat');
      }
    }, CHAT_POP_MS);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(tip);
      window.clearTimeout(chat);
    };
  }, [started, open]);

  useEffect(() => {
    function resize() {
      const next = measure();
      setViewport(next);
      dispatch({ type: 'viewport', viewport: next });
    }
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, []);

  useEffect(() => {
    function followHash() {
      const id = projectFromHash(location.hash);
      if (id) open(id);
    }
    window.addEventListener('hashchange', followHash);
    window.addEventListener('popstate', followHash);
    return () => {
      window.removeEventListener('hashchange', followHash);
      window.removeEventListener('popstate', followHash);
    };
  }, [open]);

  useEffect(() => {
    function shortcuts(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setStartOpen(false);
        setPower(false);
        setMenu(null);
      }
      if (event.altKey && event.key === 'F4' && activeId) {
        event.preventDefault();
        close(activeId);
      }
    }
    window.addEventListener('keydown', shortcuts);
    return () => window.removeEventListener('keydown', shortcuts);
  }, [activeId, close]);

  useEffect(() => {
    onCoveredChange(covered);
  }, [covered, onCoveredChange]);

  // ---- Desktop surface: icons, rubber-band selection, right-click ------------

  function iconKeys(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'Enter') {
      open(allShortcuts[index].id);
      return;
    }
    if (!['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const delta = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
    const next = (index + delta + allShortcuts.length) % allShortcuts.length;
    document.querySelector<HTMLButtonElement>(`[data-desktop-index="${next}"]`)?.focus();
    setSelected([allShortcuts[next].id]);
  }

  function beginMarquee(event: PointerEvent<HTMLElement>) {
    if (event.target !== event.currentTarget) return;
    setSelected([]);
    setStartOpen(false);
    if (event.button !== 0 || event.pointerType !== 'mouse') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setMarquee({ originX: event.clientX, originY: event.clientY, x: event.clientX, y: event.clientY, active: false });
  }

  function dragMarquee(event: PointerEvent<HTMLElement>) {
    if (!marquee) return;
    const next = { ...marquee, x: event.clientX, y: event.clientY };
    next.active = marquee.active || Math.abs(next.x - next.originX) + Math.abs(next.y - next.originY) > 4;
    setMarquee(next);
    if (!next.active) return;
    const left = Math.min(next.originX, next.x), right = Math.max(next.originX, next.x);
    const top = Math.min(next.originY, next.y), bottom = Math.max(next.originY, next.y);
    const hit: AppId[] = [];
    document.querySelectorAll<HTMLElement>('[data-desktop-index]').forEach(node => {
      const box = node.getBoundingClientRect();
      if (box.left < right && box.right > left && box.top < bottom && box.bottom > top) hit.push(allShortcuts[Number(node.dataset.desktopIndex)].id);
    });
    setSelected(hit);
  }

  function openContextMenu(event: MouseEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    const icon = target.closest<HTMLElement>('[data-desktop-index]');
    if (target !== event.currentTarget && !icon) return; // Windows keep the browser's own menu.
    event.preventDefault();
    const id = icon ? allShortcuts[Number(icon.dataset.desktopIndex)].id : undefined;
    if (id) setSelected([id]);
    setStartOpen(false);
    setMenu({ x: event.clientX, y: event.clientY, icon: id });
  }

  const menuItems = useMemo<MenuItem[]>(() => {
    if (!menu) return [];
    if (menu.icon) {
      const id = menu.icon;
      return [
        { label: t('Open'), strong: true, onSelect: () => open(id) },
        { separator: true },
        { label: t('Properties'), onSelect: () => open('skills') },
      ];
    }
    const scenes: WallpaperMode[] = WALLPAPER_MODES.filter(mode => mode !== 'photo');
    return [
      { label: t('Refresh'), onSelect: () => { setRefreshing(true); window.setTimeout(() => setRefreshing(false), 140); } },
      { label: t('Next Background'), onSelect: () => updateSettings({ wallpaper: scenes[(scenes.indexOf(settings.wallpaper) + 1) % scenes.length] }) },
      { separator: true },
      { label: t('Play Sounds'), checked: settings.sound, onSelect: toggleSound },
      { label: t('Reduce Animations'), checked: settings.reducedMotion, onSelect: () => updateSettings({ reducedMotion: !settings.reducedMotion }) },
      { label: t('CRT Monitor Effect'), checked: settings.crt, onSelect: () => updateSettings({ crt: !settings.crt }) },
      { separator: true },
      { label: t('View Source on GitHub'), onSelect: () => window.open(site.repository, '_blank', 'noopener,noreferrer') },
      { separator: true },
      { label: t('Properties'), onSelect: () => open('settings') },
    ];
  }, [menu, open, settings.wallpaper, settings.sound, settings.reducedMotion, settings.crt, toggleSound, updateSettings, t]);

  const api = useMemo<DesktopApi>(() => ({
    open, close, nudge, settings, updateSettings, resetSettings,
    logOff: onLogOff, turnOff: onTurnOff, restart: onRestart, standBy: onStandBy,
  }), [open, close, nudge, settings, updateSettings, resetSettings, onLogOff, onTurnOff, onRestart, onStandBy]);

  const closeMenu = useCallback(() => setMenu(null), []);
  const dismissNotice = useCallback(() => setNotice(null), []);
  const now = new Date();
  const localTime = now.toLocaleTimeString(locale === 'tr' ? 'tr-TR' : 'en-US', { hour: 'numeric', minute: '2-digit' });

  return (
    <DesktopContext.Provider value={api}>
      <main
        className={`desktop ${started ? 'is-started' : ''} ${refreshing ? 'is-refreshing' : ''}`}
        inert={!live}
        onPointerDown={beginMarquee}
        onPointerMove={dragMarquee}
        onPointerUp={() => setMarquee(null)}
        onLostPointerCapture={() => setMarquee(null)}
        onContextMenu={openContextMenu}
      >
        <h1 className="sr-only">{profile.name} — {t('Backend and AI engineering portfolio')}</h1>

        {[
          { label: t('Desktop shortcuts'), className: 'desktop-icons', items: desktopApps, offset: 0 },
          { label: t('Games'), className: 'desktop-icons desktop-games', items: desktopGames, offset: desktopApps.length },
        ].map(group => (
          <div key={group.label} className={group.className} aria-label={group.label}>
            {group.items.map((app, position) => {
              const index = group.offset + position;
              return (
                <button
                  key={app.id}
                  className={`desktop-icon ${selected.includes(app.id) ? 'is-selected' : ''}`}
                  style={{ '--stagger': index } as CSSProperties}
                  data-desktop-index={index}
                  aria-label={t('Open {name}', { name: t(app.label) })}
                  onFocus={() => setSelected(current => (current.includes(app.id) ? current : [app.id]))}
                  onClick={() => { setSelected([app.id]); setStartOpen(false); if (opensOnSingleTap()) open(app.id); }}
                  onDoubleClick={() => open(app.id)}
                  onKeyDown={event => iconKeys(event, index)}
                >
                  <span className="desktop-icon-art" style={{ '--icon': `url(${iconUrl(app.icon)})` } as CSSProperties}><Icon name={app.icon} size={48} /></span>
                  <span className="desktop-icon-label">{t(app.label)}</span>
                </button>
              );
            })}
          </div>
        ))}

        <div className="desktop-watermark" aria-hidden="true">
          <strong>{t("Atlas xp Professional")}</strong>
          <span>{t('Portfolio Edition · Build {version}', { version: site.version })}</span>
        </div>

        {marquee?.active && (
          <div
            className="marquee"
            aria-hidden="true"
            style={{
              left: Math.min(marquee.originX, marquee.x),
              top: Math.min(marquee.originY, marquee.y),
              width: Math.abs(marquee.x - marquee.originX),
              height: Math.abs(marquee.y - marquee.originY),
            }}
          />
        )}

        {windows.map((win, index) => (
          <Window key={win.id} window={win} viewport={viewport} active={activeId === win.id} zIndex={100 + index} dispatch={dispatch} onClose={close} onMinimize={minimize} onMaximize={maximize}>
            <Suspense fallback={<div className="window-loading" role="status"><span className="hourglass" aria-hidden="true" />{t("Loading…")}</div>}>
              <AppContent id={win.id} />
            </Suspense>
          </Window>
        ))}

        {startOpen && (
          <StartMenu
            onOpen={open}
            onDismiss={() => { setStartOpen(false); startRef.current?.focus(); }}
            onHelp={() => { setStartOpen(false); setNotice('help'); sound.play('balloon'); }}
            onLogOff={() => { setStartOpen(false); onLogOff(); }}
            onPower={() => { setStartOpen(false); setPower(true); sound.play('menu'); }}
          />
        )}

        {notice === 'welcome' && (
          <Balloon title={t("Welcome to {name}'s desktop", { name: profile.firstName })} onDismiss={dismissNotice}>
            <p>{t('Double-click a folder to look around, or press start.')}</p>
            {settings.wallpaper === 'auto' && <p>{t('It is {time} where you are, {weather}. Right-click the desktop to change it.', { time: localTime, weather: t(HILL_WEATHER[phaseAt(hourOf(now))]) })}</p>}
          </Balloon>
        )}
        {notice === 'chat' && (
          <Balloon title={t("atlascosan26 has just signed in.")} onDismiss={dismissNotice}>
            <p>{t("A message from the past is waiting.")}</p>
            <button className="xp-button is-default" onClick={() => { setNotice(null); open('chat'); }}>{t("Open conversation")}</button>
          </Balloon>
        )}
        {notice === 'help' && (
          <Balloon title={t("Using this desktop")} onDismiss={dismissNotice} lifetimeMs={20_000}>
            <p>{t("Double-click an icon to open it; on a phone, tap once. Drag a title bar to move a window and its edges to resize it.")}</p>
            <p>{t('Minimised windows wait on the taskbar. Alt + F4 closes the active one. Right-click the desktop for more.')}</p>
          </Balloon>
        )}

        {menu && <ContextMenu x={menu.x} y={menu.y} items={menuItems} onClose={closeMenu} />}

        {power && (
          <PowerDialog
            onCancel={() => setPower(false)}
            onStandBy={() => { setPower(false); onStandBy(); }}
            onTurnOff={() => { setPower(false); onTurnOff(); }}
            onRestart={() => { setPower(false); onRestart(); }}
          />
        )}

        <Taskbar
          windows={windows}
          order={order}
          activeId={activeId}
          startOpen={startOpen}
          startRef={startRef}
          soundOn={settings.sound}
          onToggleStart={toggleStart}
          onTask={pressTask}
          onShowDesktop={showDesktop}
          onOpen={open}
          onToggleSound={toggleSound}
        />
      </main>
    </DesktopContext.Provider>
  );
}
