import { useLocale } from '../lib/i18n';
import { useEffect, type ReactNode } from 'react';

type Props = { title: string; children: ReactNode; onDismiss: () => void; lifetimeMs?: number };

/** An XP notification balloon rising from the system tray. */
export default function Balloon({ title, children, onDismiss, lifetimeMs = 14_000 }: Props) {
  const { t } = useLocale();
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, lifetimeMs);
    return () => window.clearTimeout(timer);
  }, [onDismiss, lifetimeMs]);

  return (
    <div className="balloon" role="status">
      <button className="balloon-close" aria-label={t("Dismiss")} onClick={onDismiss}>×</button>
      <strong><span className="balloon-info" aria-hidden="true">i</span>{title}</strong>
      <div className="balloon-body">{children}</div>
    </div>
  );
}
