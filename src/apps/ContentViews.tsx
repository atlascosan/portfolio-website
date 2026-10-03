import { useState, type ReactNode } from 'react';
import type { AppId } from '../data/apps';
import { education, experiences, profile, projects, skills, training, type Project } from '../data/portfolio';
import Icon from '../components/Icon';

type Navigation = {open: (id: AppId) => void; close: () => void};
export function Explorer({title, count, children, open, close, project}: Navigation & {title: string; count?: string; children: ReactNode; project?: boolean}) {
  const [folders, setFolders] = useState(true);
  const [menu, setMenu] = useState<string | null>(null);
  const [help, setHelp] = useState(false);
  return <div className="explorer">
    <nav className="menu-row" aria-label="Folder menu">
      {['File', 'View', 'Tools', 'Help'].map(item => <div className="menu-item" key={item}><button onClick={() => setMenu(menu === item ? null : item)} aria-expanded={menu === item}>{item}</button>{menu === item && <div className="app-menu">
        {item === 'File' && <button onClick={close}>Close window</button>}
        {item === 'View' && <button onClick={() => {setFolders(!folders); setMenu(null);}}>{folders ? 'Hide' : 'Show'} task pane</button>}
        {item === 'Tools' && <button onClick={() => {open('settings'); setMenu(null);}}>Desktop preferences</button>}
        {item === 'Help' && <button onClick={() => {setHelp(!help); setMenu(null);}}>Using this desktop</button>}
      </div>}</div>)}
    </nav>
    <div className="explorer-toolbar"><button className="toolbar-back" onClick={() => {if(project) open('projects'); close();}}><span>➜</span>Back</button><span className="toolbar-divider"/><button onClick={() => setFolders(!folders)} aria-pressed={folders}><Icon name="folder" size={24}/>Folders</button><span className="toolbar-divider"/><span className="toolbar-location">{project ? 'Project files' : 'My documents'}</span></div>
    <div className="address-bar"><span>Address</span><div><Icon name="folder" size={16}/><span>My Computer\Atlas\{title}</span></div><button aria-label="Go to My Projects" onClick={() => open('projects')}>➜</button></div>
    {help && <div className="desktop-help">Double-click desktop folders to open them. Drag a title bar to move a window, use its corners to resize, and find minimized apps on the taskbar. On touch screens, tap once to open.<button onClick={() => setHelp(false)} aria-label="Dismiss help">×</button></div>}
    <div className={`explorer-main ${folders ? '' : 'no-taskpane'}`}>
      {folders && <aside className="task-pane">
        <div className="task-pane-section"><h3>Portfolio Tasks <span>⌃</span></h3><div><button onClick={() => open('cv')}><Icon name="document" size={16}/>View my CV</button><button onClick={() => open('msn')}><Icon name="msn" size={16}/>Send a message</button></div></div>
        <div className="task-pane-section"><h3>Other Places <span>⌃</span></h3><div><button onClick={() => open('projects')}><Icon name="folder" size={16}/>My Projects</button><button onClick={() => open('experience')}><Icon name="folder" size={16}/>Experience</button><button onClick={() => open('education')}><Icon name="folder" size={16}/>Education & Training</button><button onClick={() => open('skills')}><Icon name="computer" size={16}/>My Skills</button></div></div>
        <div className="task-pane-section"><h3>Details <span>⌃</span></h3><div className="pane-details"><strong>{title}</strong><span>Atlas Deha Coşan</span><span>{profile.focus}</span><span>Istanbul, Türkiye</span></div></div>
      </aside>}
      <div className="explorer-content">{children}</div>
    </div>
    <footer className="status-bar"><span>{count ?? 'Ready'}</span><span><Icon name="computer" size={14}/>My Computer</span></footer>
  </div>;
}

export function Projects({open}: {open: Navigation['open']}) {
  const [search, setSearch] = useState('');
  const filtered = projects.filter(p => `${p.title} ${p.summary} ${p.technologies.join(' ')}`.toLowerCase().includes(search.toLowerCase()));
  return <><div className="folder-heading"><div><span className="content-eyebrow">MY DOCUMENTS</span><h1>Things I’ve built.</h1><p>Backend systems, practical AI, and a few interesting questions.</p></div><Icon name="folder" size={58}/></div>
    <label className="project-search"><span>Find a project</span><input type="search" placeholder="Search projects or technologies…" value={search} onChange={e => setSearch(e.target.value)}/></label>
    <div className="project-list">{filtered.map((project, index) => <button className="project-folder" key={project.id} onClick={() => open(`project:${project.id}`)}><div className="project-folder-icon"><Icon name="folder" size={52}/><span>{String(index + 1).padStart(2,'0')}</span></div><div><span className="project-category">{project.category}</span><h2>{project.shortTitle}</h2><p>{project.summary}</p><div className="project-tags">{project.technologies.slice(0,3).map(t => <span key={t}>{t}</span>)}</div></div><span className="project-open" aria-hidden="true">›</span></button>)}</div>
    {!filtered.length && <p className="empty-state">No matching projects. Try another search.</p>}
    <p className="folder-footnote">4 selected projects · Open a folder to explore the details</p>
  </>;
}

export function ProjectDetail({project}: {project: Project}) {
  const [tab, setTab] = useState('Overview');
  const [copied, setCopied] = useState(false);
  async function copyLink() {try {await navigator.clipboard.writeText(`${location.origin}/#projects/${project.id}`); setCopied(true); setTimeout(() => setCopied(false), 2000);} catch {setCopied(false);}}
  return <article className="project-detail"><span className="content-eyebrow">{project.category}</span><h1>{project.title}</h1><p className="project-lead">{project.summary}</p><div className="project-tags">{project.technologies.map(t => <span key={t}>{t}</span>)}</div>
    <div className="project-tabs" role="tablist" aria-label="Project sections">{['Overview','Architecture','Screenshots'].map(t => <button role="tab" aria-selected={tab === t} aria-controls={`panel-${project.id}`} key={t} onClick={() => setTab(t)}>{t}</button>)}</div>
    <div role="tabpanel" id={`panel-${project.id}`}>
      {tab === 'Overview' && <><h2>The problem</h2><p>{project.problem}</p><h2>What I built</h2><p>{project.contribution}</p><h2>Outcomes</h2><ul className="check-list">{project.outcomes.map(o => <li key={o}>{o}</li>)}</ul></>}
      {tab === 'Architecture' && <><h2>How it fits together</h2><div className="workflow">{project.workflow.map((step, i) => <div key={step}><span>{String(i + 1).padStart(2,'0')}</span><strong>{step}</strong>{i < project.workflow.length-1 && <b aria-hidden="true">↓</b>}</div>)}</div><h2>Technical decisions</h2><ul className="check-list">{project.decisions.map(d => <li key={d}>{d}</li>)}</ul></>}
      {tab === 'Screenshots' && <><h2>A closer look</h2>{project.screenshot ? <figure className="project-screenshot"><img src={project.screenshot} alt={project.screenshotCaption}/><figcaption>{project.screenshotCaption}</figcaption></figure> : <div className="screenshot-placeholder"><Icon name="computer" size={48}/><strong>Screenshot coming soon</strong><span>{project.screenshotCaption}</span></div>}</>}
    </div>
    <div className="project-actions">{project.links.map(link => <a className="xp-button primary-button" href={link.url} key={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}<button className="xp-button" onClick={copyLink}>{copied ? 'Link copied' : 'Copy project link'}</button></div>
  </article>;
}

type Entry = {organization: string; role: string; dates: string; logo: string | null; description: string};
function EntryList({entries}: {entries: Entry[]}) {return <div className="entry-list">{entries.map(entry => <article className="portfolio-entry" key={entry.organization}><div className={`organization-logo${entry.logo === 'tacirler' ? ' organization-logo-dark' : ''}`}>{entry.logo ? <img src={`/assets/logos/${entry.logo}.png`} alt={`${entry.organization} logo`}/> : <Icon name="document" size={34}/>}</div><div><h2>{entry.organization}</h2><h3>{entry.role}</h3><span className="entry-date">{entry.dates}</span><p>{entry.description}</p></div></article>)}</div>;}

export function Experience() {return <><div className="folder-heading"><div><span className="content-eyebrow">THE JOURNEY SO FAR</span><h1>Experience.</h1><p>Building, learning, and taking ownership.</p></div><Icon name="folder" size={54}/></div><EntryList entries={experiences}/></>;}
export function Education() {return <><div className="folder-heading"><div><span className="content-eyebrow">ALWAYS LEARNING</span><h1>Education & training.</h1><p>From Istanbul to Hong Kong, and back to the code.</p></div><Icon name="folder" size={54}/></div><EntryList entries={education}/><h2 className="section-label">Courses & training</h2><EntryList entries={training}/></>;}
export function Skills() {return <><div className="folder-heading"><div><span className="content-eyebrow">SYSTEM PROPERTIES</span><h1>My toolkit.</h1><p>The technologies I work with.</p></div><Icon name="computer" size={56}/></div>{skills.map(group => <section className="skill-group" key={group.group}><h2>{group.group}</h2><div>{group.items.map(item => <span key={item}>{item}</span>)}</div></section>)}<p className="folder-footnote">No progress bars. Just tools I’ve used.</p></>;}
