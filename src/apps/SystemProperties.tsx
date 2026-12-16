import { useLocale } from '../lib/i18n';
import { useState, type KeyboardEvent } from 'react';
import { site } from '../data/portfolio';
import { usePortfolio } from '../data/localizedPortfolio';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

const TABS = ['General', 'Toolkit'] as const;
type Tab = (typeof TABS)[number];

/** One branch of the Device Manager-style tree. */
function Branch({ label, items }: { label: string; items: string[] }) {
  const { t } = useLocale();
  const [open, setOpen] = useState(true);
  return (
    <li role="treeitem" aria-expanded={open} aria-selected="false">
      <button className="tree-toggle" onClick={() => setOpen(current => !current)} aria-label={t(open ? 'Collapse {name}' : 'Expand {name}', { name: label })}>
        <span className="tree-box" aria-hidden="true">{open ? '−' : '+'}</span>
        <Icon name="folder" size={16} />
        <span>{label}</span>
      </button>
      {open && (
        <ul role="group">
          {items.map(item => <li role="treeitem" aria-selected="false" key={item}><span className="tree-chip" aria-hidden="true" />{item}</li>)}
        </ul>
      )}
    </li>
  );
}

/**
 * "My Skills", presented as XP's System Properties: a General tab that
 * introduces the machine's owner and a Device Manager tree of the toolkit.
 */
export default function SystemProperties() {
  const { t } = useLocale();
  const { close, open } = useDesktop();
  const { education, profile, skills } = usePortfolio();
  const [tab, setTab] = useState<Tab>('General');
  const degree = education[0];

  function tabKeys(event: KeyboardEvent, index: number) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = TABS[(index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`system-tab-${next}`)?.focus();
  }

  return (
    <div className="dialog">
      <div className="tab-strip" role="tablist" aria-label={t("System Properties")}>
        {TABS.map((name, index) => (
          <button role="tab" id={`system-tab-${name}`} aria-selected={tab === name} aria-controls="system-panel" tabIndex={tab === name ? 0 : -1} key={name} onClick={() => setTab(name)} onKeyDown={event => tabKeys(event, index)}>{t(name)}</button>
        ))}
      </div>
      <div className="dialog-panel" role="tabpanel" id="system-panel" aria-labelledby={`system-tab-${tab}`}>
        {tab === 'General' && (
          <div className="system-general">
            <div className="system-art" aria-hidden="true">
              <div className="monitor"><div className="monitor-screen"><img src="/assets/icons/xp-flag.png" alt="" width="62" height="55" /></div></div>
            </div>
            <dl>
              <dt>{t("System:")}</dt>
              <dd>{t("Atlas xp Professional")}</dd>
              <dd>{t("Portfolio Edition")}</dd>
              <dd>{t("Version")}{" "}{site.version}</dd>
              <dt>{t("Registered to:")}</dt>
              <dd>{profile.name}</dd>
              <dd>{profile.focus}</dd>
              <dd>{profile.location}</dd>
              <dt>{t("Computer:")}</dt>
              <dd>{degree.role}</dd>
              <dd>{degree.organization}</dd>
              <dd>{degree.dates}</dd>
            </dl>
            <p className="system-status"><span className="live-dot" aria-hidden="true" />{profile.availability}</p>
          </div>
        )}
        {tab === 'Toolkit' && (
          <>
            <p className="dialog-note">{t("The technologies I work with, grouped the way Device Manager would. No progress bars — just tools I have used.")}</p>
            <div className="tree-view">
              <ul role="tree" aria-label={t("Toolkit")}>
                <li role="treeitem" aria-expanded="true" aria-selected="false">
                  <span className="tree-root"><Icon name="computer" size={16} />ATLAS-PC</span>
                  <ul role="group">
                    {skills.map(group => <Branch key={group.group} label={group.group} items={group.items} />)}
                  </ul>
                </li>
              </ul>
            </div>
          </>
        )}
      </div>
      <div className="dialog-actions">
        <button className="xp-button" onClick={() => open('cv')}>{t("View CV…")}</button>
        <span />
        <button className="xp-button is-default" onClick={() => close('skills')}>{t("OK")}</button>
        <button className="xp-button" onClick={() => close('skills')}>{t("Cancel")}</button>
      </div>
    </div>
  );
}
