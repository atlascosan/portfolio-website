import { memo, useEffect, useState, type RefObject } from 'react';
import type { AppId } from '../data/apps';
import type { DesktopWindow } from '../lib/windows';
import Icon from '../components/Icon';

type Props = {
  windows: DesktopWindow[];
  /** Taskbar buttons keep the order their windows were first opened in. */
  order: AppId[];
  activeId?: AppId;
  startOpen: boolean;
  startRef: RefObject<HTMLButtonElement | null>;
  soundOn: boolean;
  onToggleStart: () => void;
  onTask: (id: AppId) => void;
  onShowDesktop: () => void;
  onOpen: (id: AppId) => void;
  onToggleSound: () => void;
};

function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg className="tray-speaker" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M2 6h3l4-3.5v11L5 10H2z" fill="#f4f6fb" stroke="#2b3f6b" strokeWidth=".8" strokeLinejoin="round" />
      {muted
        ? <path d="m10.6 5.6 4 4.8m0-4.8-4 4.8" stroke="#ff5a3c" strokeWidth="1.7" strokeLinecap="round" />
        : <path d="M11 5.4c1 .8 1 4.4 0 5.2M12.9 3.6c2 1.8 2 7 0 8.8" fill="none" stroke="#f4f6fb" strokeWidth="1.1" strokeLinecap="round" />}
    </svg>
  );
}

/** Ticks on the minute rather than on an arbitrary interval, so it never lags. */
function Clock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer = 0;
    function schedule() {
      timer = window.setTimeout(() => { setNow(new Date()); schedule(); }, 60_000 - (Date.now() % 60_000) + 50);
    }
    schedule();
    const resync = () => { if (!document.hidden) setNow(new Date()); };
    document.addEventListener('visibilitychange', resync);
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', resync); };
  }, []);
  return (
    <time dateTime={now.toISOString()} title={now.toLocaleDateString('en-GB', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}>
      {now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
    </time>
  );
}

function Taskbar({ windows, order, activeId, startOpen, startRef, soundOn, onToggleStart, onTask, onShowDesktop, onOpen, onToggleSound }: Props) {
  const byId = new Map(windows.map(win => [win.id, win]));
  return (
    <footer className="taskbar">
      <button ref={startRef} className={`start-button ${startOpen ? 'is-open' : ''}`} aria-label="Start menu" aria-haspopup="menu" aria-expanded={startOpen} onClick={onToggleStart}>
        <Icon name="windows" size={22} /><span>start</span>
      </button>
      <div className="quick-launch">
        <button aria-label="Show desktop" title="Show Desktop" onClick={onShowDesktop}><Icon name="computer" size={16} /></button>
        <button aria-label="Open MSN Messenger" title="MSN Messenger" onClick={() => onOpen('msn')}><Icon name="msn" size={16} /></button>
      </div>
      <div className="taskbar-apps">
        {order.map(id => {
          const win = byId.get(id);
          if (!win) return null;
          const pressed = activeId === id && !win.minimized;
          return (
            <button key={id} data-task-id={id} className={pressed ? 'is-active' : ''} aria-label={`${win.minimized ? 'Restore' : pressed ? 'Minimize' : 'Focus'} ${win.title}`} aria-pressed={pressed} title={win.title} onClick={() => onTask(id)}>
              <Icon name={win.icon} size={16} /><span>{win.title}</span>
            </button>
          );
        })}
      </div>
      <div className="system-tray">
        <button aria-label={soundOn ? 'Mute sounds' : 'Turn sounds on'} aria-pressed={soundOn} title={soundOn ? 'Sounds: on' : 'Sounds: off'} onClick={onToggleSound}><SpeakerIcon muted={!soundOn} /></button>
        <button aria-label="Open Outlook Express" title="Outlook Express" onClick={() => onOpen('mail')}><Icon name="mail" size={16} /></button>
        <Clock />
      </div>
    </footer>
  );
}

export default memo(Taskbar);
