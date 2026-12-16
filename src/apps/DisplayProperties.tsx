import { useLocale } from '../lib/i18n';
import { useEffect, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { desktopConfig } from '../data/desktop';
import { paletteFor, toCss, WALLPAPER_LABELS, WALLPAPER_MODES, type WallpaperMode } from '../lib/sky';
import { sound } from '../lib/sound';
import { useDesktop } from '../shell/context';

const TABS = ['Desktop', 'Screen Saver', 'Effects'] as const;
type Tab = (typeof TABS)[number];

/** The little monitor that previews the chosen background, as in XP. */
function MonitorPreview({ mode, saver }: { mode: WallpaperMode; saver?: boolean }) {
  // Re-read the clock every minute so the "follows your clock" preview stays honest.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (saver) {
    return <div className="monitor" aria-hidden="true"><div className="monitor-screen is-saver"><img src="/assets/icons/xp-flag.png" alt="" width="40" height="35" /></div></div>;
  }
  if (mode === 'photo') {
    return <div className="monitor" aria-hidden="true"><div className="monitor-screen" style={{ backgroundImage: `url(${desktopConfig.wallpaper})` }} /></div>;
  }
  const palette = paletteFor(mode, now);
  const scene = {
    '--sky': `linear-gradient(${toCss(palette.skyTop)}, ${toCss(palette.skyMid)} 48%, ${toCss(palette.skyHorizon)} 70%)`,
    '--hill': `linear-gradient(${toCss(palette.hillLit)}, ${toCss(palette.hillMid)} 45%, ${toCss(palette.hillShade)})`,
    '--cloud': toCss(palette.cloudLit),
    '--orb': palette.orbRadius > 0 ? toCss(palette.glow) : 'transparent',
    '--orb-x': `${palette.orbX * 100}%`,
    '--orb-y': `${(1 - palette.orbY) * 100}%`,
  } as CSSProperties;
  return <div className="monitor" aria-hidden="true"><div className="monitor-screen is-scene" style={scene}><i className="scene-orb" /><i className="scene-cloud" /><i className="scene-hill" /></div></div>;
}

/** Control Panel → Display: background, screen saver, and sound and motion preferences. */
export default function DisplayProperties() {
  const { t } = useLocale();
  const { close, settings, updateSettings, resetSettings, standBy } = useDesktop();
  const [tab, setTab] = useState<Tab>('Desktop');

  function tabKeys(event: KeyboardEvent, index: number) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = TABS[(index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`display-tab-${next.replace(' ', '-')}`)?.focus();
  }

  function setSound(enabled: boolean) {
    updateSettings({ sound: enabled });
    sound.setEnabled(enabled);
    if (enabled) sound.play('balloon');
  }

  return (
    <div className="dialog">
      <div className="tab-strip" role="tablist" aria-label={t("Display Properties")}>
        {TABS.map((name, index) => (
          <button role="tab" id={`display-tab-${name.replace(' ', '-')}`} aria-selected={tab === name} aria-controls="display-panel" tabIndex={tab === name ? 0 : -1} key={name} onClick={() => setTab(name)} onKeyDown={event => tabKeys(event, index)}>{t(name)}</button>
        ))}
      </div>
      <div className="dialog-panel" role="tabpanel" id="display-panel" aria-labelledby={`display-tab-${tab.replace(' ', '-')}`}>
        {tab === 'Desktop' && <>
          <MonitorPreview mode={settings.wallpaper} />
          <span className="field-label" id="background-label">{t("Background:")}</span>
          <div className="list-box" role="listbox" aria-labelledby="background-label">
            {WALLPAPER_MODES.map(mode => (
              <button role="option" aria-selected={settings.wallpaper === mode} key={mode} onClick={() => updateSettings({ wallpaper: mode })}>
                <span className={`swatch swatch-${mode}`} aria-hidden="true" />{t(WALLPAPER_LABELS[mode])}
              </button>
            ))}
          </div>
          <p className="dialog-note">{t("The live backgrounds are drawn in real time on your graphics card. The first one follows your local time: the hill has a sunrise, a golden hour and a night sky.")}</p>
        </>}
        {tab === 'Screen Saver' && <>
          <MonitorPreview mode={settings.wallpaper} saver />
          <fieldset className="group-box">
            <legend>{t("Screen saver")}</legend>
            <div className="field-row">
              <span className="select-like">Atlas xp</span>
              <button className="xp-button" onClick={standBy}>{t("Preview")}</button>
            </div>
            <p className="dialog-note">{t("Starts after five minutes without a key press or pointer movement. Move the pointer to come back.")}</p>
          </fieldset>
        </>}
        {tab === 'Effects' && <>
          <fieldset className="group-box">
            <legend>{t("Monitor")}</legend>
            <label className="check-row"><input type="checkbox" checked={settings.crt} onChange={event => updateSettings({ crt: event.target.checked })} />{t("CRT monitor effect")}</label>
            <p className="dialog-note">{t("Scan lines and curved glass over the whole screen, like a monitor from 2001.")}</p>
          </fieldset>
          <fieldset className="group-box">
            <legend>{t("Sound")}</legend>
            <label className="check-row"><input type="checkbox" checked={settings.sound} onChange={event => setSound(event.target.checked)} />{t("Play interface sounds")}</label>
            <p className="dialog-note">{t("Every sound is synthesised in your browser; nothing is downloaded. Off by default.")}</p>
          </fieldset>
          <fieldset className="group-box">
            <legend>{t("Motion")}</legend>
            <label className="check-row"><input type="checkbox" checked={settings.reducedMotion} onChange={event => updateSettings({ reducedMotion: event.target.checked })} />{t("Reduce animations")}</label>
            <p className="dialog-note">{t("Stills the clouds and removes window transitions. Follows your system setting until you change it here.")}</p>
          </fieldset>
          <button className="xp-button" onClick={resetSettings}>{t("Restore Defaults")}</button>
        </>}
      </div>
      <div className="dialog-actions">
        <span className="dialog-saved">{t("Saved on this device")}</span>
        <span />
        <button className="xp-button is-default" onClick={() => close('settings')}>{t("OK")}</button>
        <button className="xp-button" onClick={() => close('settings')}>{t("Cancel")}</button>
      </div>
    </div>
  );
}
