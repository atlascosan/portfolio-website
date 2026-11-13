import { useEffect, useRef, type KeyboardEvent } from 'react';
import Icon from '../components/Icon';

type Props = { onStandBy: () => void; onTurnOff: () => void; onRestart: () => void; onCancel: () => void };

/** "Turn off computer": the desktop drains to grey behind it, as it did on XP. */
export default function PowerDialog({ onStandBy, onTurnOff, onRestart, onCancel }: Props) {
  const first = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLElement>(null);

  useEffect(() => {
    first.current?.focus({ preventScroll: true });
  }, []);

  /** Keep Tab inside the dialog while it is open. */
  function trapFocus(event: KeyboardEvent) {
    if (event.key !== 'Tab') return;
    const buttons = [...(dialog.current?.querySelectorAll<HTMLElement>('button') ?? [])];
    if (!buttons.length) return;
    const edge = event.shiftKey ? buttons[0] : buttons[buttons.length - 1];
    if (document.activeElement === edge) {
      event.preventDefault();
      (event.shiftKey ? buttons[buttons.length - 1] : buttons[0]).focus();
    }
  }

  return (
    <div className="power-overlay" onPointerDown={event => { if (event.target === event.currentTarget) onCancel(); }}>
      <section ref={dialog} role="dialog" aria-modal="true" aria-label="Turn off computer" className="power-dialog" onKeyDown={trapFocus}>
        <header><span>Turn off computer</span><Icon name="windows" size={30} /></header>
        <div className="power-options">
          <button ref={first} onClick={onStandBy}><span className="power-option power-standby" aria-hidden="true" />Stand By</button>
          <button onClick={onTurnOff}><span className="power-option power-turnoff" aria-hidden="true" />Turn Off</button>
          <button onClick={onRestart}><span className="power-option power-restart" aria-hidden="true" />Restart</button>
        </div>
        <footer><button className="xp-button" onClick={onCancel}>Cancel</button></footer>
      </section>
    </div>
  );
}
