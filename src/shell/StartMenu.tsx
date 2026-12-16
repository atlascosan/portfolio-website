import { useLocale } from '../lib/i18n';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { apps, desktopApps, programs, type AppId } from '../data/apps';
import { profile, site } from '../data/portfolio';
import Icon from '../components/Icon';

type Props = {
  onOpen: (id: AppId) => void;
  onDismiss: () => void;
  onHelp: () => void;
  onLogOff: () => void;
  onPower: () => void;
};

/** Folders shown in the blue right-hand column, in XP's "My Documents" position. */
const PLACES = desktopApps.filter(app => ['projects', 'experience', 'education', 'skills', 'cv'].includes(app.id));

export default function StartMenu({ onOpen, onDismiss, onHelp, onLogOff, onPower }: Props) {
  const { t } = useLocale();
  const [allPrograms, setAllPrograms] = useState(false);
  const menu = useRef<HTMLElement>(null);

  useEffect(() => {
    menu.current?.querySelector<HTMLElement>('.start-left button, .start-left a')?.focus({ preventScroll: true });
  }, []);

  /** Up and down move through every item; the menu is one roving list. */
  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('button, a') ?? [])].filter(item => item.offsetParent !== null);
    if (!items.length) return;
    event.preventDefault();
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  }

  return (
    <>
      <button className="start-dismiss" aria-label={t("Close Start menu")} tabIndex={-1} onClick={onDismiss} />
      <nav ref={menu} className="start-menu" aria-label={t("Start menu")} onKeyDown={navigate}>
        <header>
          <span className="start-avatar"><Icon name="user" size={42} /></span>
          <strong>{profile.name}</strong>
        </header>
        <div className="start-columns">
          <div className="start-left">
            <a className="start-pinned" href={profile.linkedin} target="_blank" rel="noreferrer">
              <Icon name="computer" size={32} /><span><strong>{t("Internet")}</strong><small>{t("My LinkedIn profile")}</small></span>
            </a>
            <button className="start-pinned" onClick={() => onOpen('mail')}>
              <Icon name="mail" size={32} /><span><strong>{t("E-mail")}</strong><small>Outlook Express</small></span>
            </button>
            <div className="start-separator" />
            <button onClick={() => onOpen('msn')}><Icon name="msn" size={32} /><span>MSN Messenger</span></button>
            <button onClick={() => onOpen('terminal')}><Icon name="terminal" size={32} /><span>{t("Command Prompt")}</span></button>
            <button onClick={() => onOpen('solitaire')}><Icon name="solitaire.svg" size={32} /><span>{t("Solitaire")}</span></button>
            <button onClick={() => onOpen('chess')}><Icon name="chess.svg" size={32} /><span>{t("Chess")}<small>{t("Play Atlas at 12, 15 or 22")}</small></span></button>
            <button onClick={() => onOpen('doom')}><Icon name="doom.svg" size={32} /><span>Doom<small>{t("The real engine, in WebAssembly")}</small></span></button>
            <a href={profile.github} target="_blank" rel="noreferrer"><Icon name="folder" size={32} /><span>{t("My GitHub")}<small>github.com/atlascosan</small></span></a>
            <div className="start-spacer" />
            <div className="start-separator" />
            <button className="start-all-programs" aria-expanded={allPrograms} onClick={() => setAllPrograms(open => !open)}>
              <strong>{t("All Programs")}</strong><span className="start-arrow" aria-hidden="true" />
            </button>
          </div>
          <div className="start-right">
            {PLACES.map((app, index) => (
              <button key={app.id} className={index < 2 ? 'start-strong' : ''} onClick={() => onOpen(app.id)}><Icon name={app.icon} size={24} /><span>{t(app.label)}</span></button>
            ))}
            <div className="start-separator" />
            <button onClick={() => onOpen('settings')}><Icon name="computer" size={24} /><span>{t("Control Panel")}</span></button>
            <div className="start-separator" />
            <button onClick={onHelp}><span className="start-help-icon" aria-hidden="true">?</span><span>{t("Help and Support")}</span></button>
            <a href={site.repository} target="_blank" rel="noreferrer"><Icon name="terminal" size={24} /><span>{t("View Source…")}</span></a>
          </div>
          {allPrograms && (
            <div className="start-programs" role="menu" aria-label={t("All Programs")}>
              {programs.map(id => (
                <button key={id} role="menuitem" onClick={() => onOpen(id)}><Icon name={apps[id].icon} size={16} /><span>{t(apps[id].title)}</span></button>
              ))}
            </div>
          )}
        </div>
        <footer>
          <button onClick={onLogOff}><span className="start-glyph start-glyph-logoff" aria-hidden="true" />{t("Log Off")}</button>
          <button onClick={onPower}><span className="start-glyph start-glyph-power" aria-hidden="true" />{t("Turn Off Computer")}</button>
        </footer>
      </nav>
    </>
  );
}
