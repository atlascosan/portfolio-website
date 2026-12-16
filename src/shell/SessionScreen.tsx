import { useEffect, useRef, useState, type ReactNode } from 'react';
import { profile } from '../data/portfolio';
import Icon from '../components/Icon';
import { useLocale } from '../lib/i18n';
import type { Locale } from '../lib/locale';

export type Phase = 'booting' | 'welcome' | 'desktop' | 'login' | 'shutdown' | 'off' | 'standby';

type Props = {
  phase: Phase;
  /** Shown on the shut-down screen: "restarting" or "shutting down". */
  restarting: boolean;
  onLogOn: (locale: Locale) => void;
  onTurnOff: () => void;
  onPowerOn: () => void;
  onWake: () => void;
};

const EXIT_MS = 420;

const PROFILE_FLAGS: Record<Locale, string> = {
  en: '/assets/icons/flag-gb.svg',
  tr: '/assets/icons/flag-tr.svg',
};

function Brand() {
  const { t } = useLocale();
  return (
    <div className="session-brand" aria-hidden="true">
      <img src="/assets/icons/xp-flag.png" width="104" height="92" alt="" draggable={false} />
      <p className="session-brand-name">Atlas<span>xp</span></p>
      <p className="session-brand-edition">{t('Portfolio Edition')}</p>
    </div>
  );
}

function UserTile({ status, name = profile.name, language }: { status: string; name?: string; language?: Locale }) {
  return (
    <div className="session-user">
      <span className="session-avatar">
        {language
          ? <img className="session-profile-flag" src={PROFILE_FLAGS[language]} width={52} height={52} alt="" draggable={false} />
          : <Icon name="user" size={48} />}
      </span>
      <span className="session-user-text"><strong>{name}</strong><small>{status}</small></span>
    </div>
  );
}

/** The blue XP log-on frame shared by the welcome, log-on and shut-down screens. */
function Frame({ leaving, label, children, footer }: { leaving: boolean; label: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className={`session ${leaving ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
      <div className="session-bar session-bar-top" />
      <div className="session-stage">{children}</div>
      <div className="session-bar session-bar-bottom">{footer}</div>
    </div>
  );
}

/** XP's default screen saver: the logo drifting to a new spot every few seconds. */
function Screensaver({ onWake }: { onWake: () => void }) {
  const { t } = useLocale();
  const [spot, setSpot] = useState({ x: 50, y: 45, key: 0 });
  useEffect(() => {
    const timer = window.setInterval(() => {
      setSpot(current => ({ x: 14 + Math.random() * 72, y: 16 + Math.random() * 62, key: current.key + 1 }));
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    // Ignore the click or key press that started stand-by.
    const armed = window.setTimeout(() => {
      window.addEventListener('pointerdown', onWake);
      window.addEventListener('keydown', onWake);
      window.addEventListener('pointermove', wakeOnTravel);
    }, 600);
    let travelled = 0;
    function wakeOnTravel(event: PointerEvent) {
      travelled += Math.abs(event.movementX) + Math.abs(event.movementY);
      if (travelled > 40) onWake();
    }
    return () => {
      window.clearTimeout(armed);
      window.removeEventListener('pointerdown', onWake);
      window.removeEventListener('keydown', onWake);
      window.removeEventListener('pointermove', wakeOnTravel);
    };
  }, [onWake]);
  return (
    <div className="screensaver" role="dialog" aria-modal="true" aria-label={t('Screen saver. Press any key to return.')}>
      <div className="screensaver-logo" key={spot.key} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} aria-hidden="true">
        <img src="/assets/icons/xp-flag.png" width="92" height="81" alt="" draggable={false} />
        <span>Atlas<i>xp</i></span>
      </div>
      <span className="sr-only">{t('Press any key or move the pointer to return to the desktop.')}</span>
    </div>
  );
}

/**
 * Everything that is not the desktop itself: the welcome and log-on screens,
 * shutting down, the powered-off state and the screen saver. Screens fade out
 * rather than vanish, so the outgoing one lingers briefly while it leaves.
 */
export default function SessionScreen({ phase, restarting, onLogOn, onTurnOff, onPowerOn, onWake }: Props) {
  const { t } = useLocale();
  const [shown, setShown] = useState<Phase>(phase);
  const [leaving, setLeaving] = useState(false);
  const focusTarget = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (phase === shown) {
      setLeaving(false);
      return;
    }
    // Entering a screen is immediate; only the return to the desktop cross-fades.
    if (phase !== 'desktop' || shown === 'standby' || shown === 'booting') {
      setShown(phase);
      setLeaving(false);
      return;
    }
    setLeaving(true);
    const timer = window.setTimeout(() => { setShown(phase); setLeaving(false); }, EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [phase, shown]);

  useEffect(() => {
    if (shown === 'login' || shown === 'off') focusTarget.current?.focus({ preventScroll: true });
  }, [shown]);

  if (shown === 'desktop' || shown === 'booting') return null;
  if (shown === 'standby') return <Screensaver onWake={onWake} />;

  if (shown === 'off') {
    return (
      <div className="power-off" role="dialog" aria-modal="true" aria-label={t("The computer is off")}>
        <div className="power-off-flash" aria-hidden="true" />
        <div className="power-off-content">
          <p>{t('It is now safe to turn off your computer.')}</p>
          <button ref={focusTarget} className="power-button" onClick={onPowerOn} aria-label={t("Turn the computer back on")}>
            <span aria-hidden="true" />
          </button>
          <small>{t('or press the power button to start Atlas xp again')}</small>
        </div>
      </div>
    );
  }

  if (shown === 'shutdown') {
    return (
      <Frame leaving={false} label={t(restarting ? 'Restarting' : 'Shutting down')}>
        <div><Brand /></div>
        <div className="session-divider" aria-hidden="true" />
        <p className="session-message" role="status">{t(restarting ? 'Atlas xp is restarting…' : 'Saving your settings…')}</p>
      </Frame>
    );
  }

  if (shown === 'login') {
    return (
      <Frame
        leaving={leaving}
        label="Choose a profile / Profil seçin"
        footer={<>
          <button className="session-turn-off" onClick={onTurnOff}><span className="power-glyph" aria-hidden="true" />{t("Turn off computer")}</button>
          <p className="session-hint">{t('After you log on, open My Projects to see what Atlas has built.')}</p>
        </>}
      >
        <div className="session-intro"><Brand /><p><span lang="en">Choose a profile</span><br /><span lang="tr">Profil seçin</span></p></div>
        <div className="session-divider" aria-hidden="true" />
        <div className="session-profiles">
          <button ref={focusTarget} className="session-user-button" lang="en" onClick={() => onLogOn('en')}>
            <UserTile name="English" status="English desktop" language="en" />
          </button>
          <button className="session-user-button" lang="tr" onClick={() => onLogOn('tr')}>
            <UserTile name="Türkçe" status="Türkçe masaüstü" language="tr" />
          </button>
        </div>
      </Frame>
    );
  }

  return (
    <Frame leaving={leaving} label={t('Welcome')}>
      <p className="session-welcome" aria-hidden="true">{t("welcome")}</p>
      <div className="session-divider" aria-hidden="true" />
      <div role="status"><UserTile status={t('Loading your personal settings…')} /></div>
    </Frame>
  );
}
