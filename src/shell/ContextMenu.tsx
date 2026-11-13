import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';

export type MenuItem =
  | { separator: true }
  | { separator?: false; label: string; onSelect: () => void; checked?: boolean; strong?: boolean };

type Props = { x: number; y: number; items: MenuItem[]; onClose: () => void };

/** A right-click menu that keeps itself on screen and works from the keyboard. */
export default function ContextMenu({ x, y, items, onClose }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: x, top: y });

  useLayoutEffect(() => {
    const node = menu.current;
    if (!node) return;
    const { width, height } = node.getBoundingClientRect();
    setPosition({
      left: Math.max(4, Math.min(x, window.innerWidth - width - 4)),
      top: Math.max(4, Math.min(y, window.innerHeight - height - 4)),
    });
    node.querySelector<HTMLElement>('[role^="menuitem"]')?.focus({ preventScroll: true });
  }, [x, y]);

  useEffect(() => {
    function dismiss(event: Event) {
      if (!menu.current?.contains(event.target as Node)) onClose();
    }
    window.addEventListener('pointerdown', dismiss, true);
    window.addEventListener('blur', onClose);
    window.addEventListener('resize', onClose);
    return () => {
      window.removeEventListener('pointerdown', dismiss, true);
      window.removeEventListener('blur', onClose);
      window.removeEventListener('resize', onClose);
    };
  }, [onClose]);

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const entries = [...(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const index = entries.indexOf(document.activeElement as HTMLElement);
    entries[(index + (event.key === 'ArrowDown' ? 1 : -1) + entries.length) % entries.length]?.focus();
  }

  return (
    <div ref={menu} className="context-menu" role="menu" style={position} onKeyDown={navigate} onContextMenu={event => event.preventDefault()}>
      {items.map((item, index) => item.separator
        ? <div key={index} className="context-separator" role="separator" />
        : (
          <button
            key={index}
            role={item.checked === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.checked}
            className={item.strong ? 'is-default' : ''}
            onClick={() => { onClose(); item.onSelect(); }}
          >
            <span className="context-check" aria-hidden="true">{item.checked ? '✓' : ''}</span>{item.label}
          </button>
        ))}
    </div>
  );
}
