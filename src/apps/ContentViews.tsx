import { useLocale } from '../lib/i18n';
import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import type { Project } from '../data/portfolio';
import { usePortfolio } from '../data/localizedPortfolio';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

/** XP's group heading: a label that trails off into a fading rule. */
function GroupHeading({ children }: { children: string }) {
  return <h2 className="group-heading">{children}</h2>;
}

function FolderHeader({ eyebrow, title, lead, icon }: { eyebrow: string; title: string; lead: string; icon: string }) {
  return (
    <header className="folder-header">
      <div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{lead}</p></div>
      <Icon name={icon} size={56} />
    </header>
  );
}

export function Projects() {
  const { t, formatLocale } = useLocale();
  const { open } = useDesktop();
  const { projects } = usePortfolio();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase(formatLocale);
  const matches = projects.filter(project => `${project.title} ${project.category} ${project.summary} ${project.technologies.join(' ')}`.toLocaleLowerCase(formatLocale).includes(needle));
  return (
    <>
      <FolderHeader eyebrow={t("My Documents")} title={t("Things I’ve built.")} lead={t("Backend systems, practical AI, and a few interesting questions.")} icon="folder" />
      <label className="filter-field">
        <span>{t("Look for")}</span>
        <input type="search" placeholder={t("a project or a technology, e.g. Python")} value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <GroupHeading>{needle ? t('Search results ({count})', { count: matches.length }) : t('Selected work ({count})', { count: projects.length })}</GroupHeading>
      <div className="tile-grid">
        {matches.map(project => (
          <button className="tile" key={project.id} onClick={() => open(`project:${project.id}`)}>
            <Icon name="folder" size={48} />
            <span className="tile-text">
              <strong>{project.shortTitle}</strong>
              <small>{project.category}</small>
              <span>{project.summary}</span>
              <span className="tag-row">{project.technologies.slice(0, 3).map(tag => <i key={tag}>{tag}</i>)}</span>
            </span>
          </button>
        ))}
      </div>
      {!matches.length && <p className="empty-state">{t('Nothing matches “{query}”. Try a technology such as Python or SQL.', { query: query.trim() })}</p>}
    </>
  );
}

/** The project's workflow as a pipeline, with data visibly moving between stages. */
function Pipeline({ steps }: { steps: string[] }) {
  const { t } = useLocale();
  return (
    <ol className="pipeline" aria-label={t("How the system fits together")}>
      {steps.map((step, index) => (
        <li key={step} style={{ '--step': index } as CSSProperties}>
          <span className="pipeline-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <strong>{step}</strong>
        </li>
      ))}
    </ol>
  );
}

export function ProjectDetail({ project }: { project: Project }) {
  const { t } = useLocale();
  const tabs = ['Overview', 'Architecture', ...(project.screenshot ? ['Screenshots'] : [])];
  const [tab, setTab] = useState('Overview');
  const [copied, setCopied] = useState(false);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${location.origin}/#projects/${project.id}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  function tabKeys(event: KeyboardEvent, index: number) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    setTab(next);
    document.getElementById(`tab-${project.id}-${next}`)?.focus();
  }

  return (
    <article className="case-study">
      <span className="eyebrow">{project.category}</span>
      <h1>{project.title}</h1>
      <p className="case-lead">{project.summary}</p>
      <div className="tag-row">{project.technologies.map(tag => <i key={tag}>{tag}</i>)}</div>

      <div className="tab-strip" role="tablist" aria-label={t("Project sections")}>
        {tabs.map((name, index) => (
          <button role="tab" id={`tab-${project.id}-${name}`} aria-selected={tab === name} aria-controls={`panel-${project.id}`} tabIndex={tab === name ? 0 : -1} key={name} onClick={() => setTab(name)} onKeyDown={event => tabKeys(event, index)}>{t(name)}</button>
        ))}
      </div>
      <div className="tab-panel" role="tabpanel" id={`panel-${project.id}`} aria-labelledby={`tab-${project.id}-${tab}`} key={tab}>
        {tab === 'Overview' && <>
          <h2>{t("The problem")}</h2>
          <p>{project.problem}</p>
          <h2>{t("What I built")}</h2>
          <p>{project.contribution}</p>
          <h2>{t("Outcomes")}</h2>
          <ul className="check-list">{project.outcomes.map(outcome => <li key={outcome}>{outcome}</li>)}</ul>
        </>}
        {tab === 'Architecture' && <>
          <h2>{t("How it fits together")}</h2>
          <Pipeline steps={project.workflow} />
          <h2>{t("Technical decisions")}</h2>
          <ul className="check-list">{project.decisions.map(decision => <li key={decision}>{decision}</li>)}</ul>
        </>}
        {tab === 'Screenshots' && project.screenshot && (
          <figure className="case-figure"><img src={project.screenshot} alt={project.screenshotCaption} /><figcaption>{project.screenshotCaption}</figcaption></figure>
        )}
      </div>

      <div className="case-actions">
        {project.links.map(link => <a className="xp-button is-default" href={link.url} key={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}
        <button className="xp-button" onClick={() => void copyLink()}>{copied ? t("Link copied") : t("Copy project link")}</button>
      </div>
    </article>
  );
}

type Entry = { organization: string; role: string; dates: string; logo: string | null; description: string; current: boolean };

/** Entries on a vertical rule; roles that are still running get a live marker. */
function Timeline({ entries }: { entries: Entry[] }) {
  const { t } = useLocale();
  return (
    <ol className="timeline">
      {entries.map(entry => {
        const current = entry.current;
        return (
          <li className={`timeline-entry ${current ? 'is-current' : ''}`} key={entry.organization}>
            <div className={`logo-plate ${entry.logo === 'tacirler' ? 'is-dark' : ''}`}>
              {entry.logo ? <img src={`/assets/logos/${entry.logo}.png`} alt={t('{name} logo', { name: entry.organization })} loading="lazy" /> : <Icon name="document" size={34} />}
            </div>
            <div className="timeline-text">
              <h3>{entry.organization}</h3>
              <p className="timeline-role">{entry.role}</p>
              <p className="timeline-dates">{current && <span className="live-dot" aria-hidden="true" />}{entry.dates}</p>
              <p>{entry.description}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function Experience() {
  const { experiences } = usePortfolio();
  const { t } = useLocale();
  return (
    <>
      <FolderHeader eyebrow={t("The journey so far")} title={t("Experience.")} lead={t("Building, learning, and taking ownership.")} icon="folder" />
      <GroupHeading>{t('Roles ({count})', { count: experiences.length })}</GroupHeading>
      <Timeline entries={experiences} />
    </>
  );
}

export function Education() {
  const { education, training } = usePortfolio();
  const { t } = useLocale();
  return (
    <>
      <FolderHeader eyebrow={t("Always learning")} title={t("Education & training.")} lead={t("From Istanbul to Hong Kong, and back to the code.")} icon="folder" />
      <GroupHeading>{t('Degrees ({count})', { count: education.length })}</GroupHeading>
      <Timeline entries={education} />
      <GroupHeading>{t('Courses & training ({count})', { count: training.length })}</GroupHeading>
      <Timeline entries={training} />
    </>
  );
}
