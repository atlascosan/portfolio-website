import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { AppId } from '../data/apps';
import { profile, type Project } from '../data/portfolio';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

type Props = {
  windowId: AppId;
  title: string;
  /** Shown in the address bar after `C:\Atlas\`. */
  path: string;
  status: string;
  /** Set when the window shows a single project's case study. */
  project?: Project;
  children: ReactNode;
};

type MenuName = 'File' | 'View' | 'Tools' | 'Help';
const MENUS: MenuName[] = ['File', 'View', 'Tools', 'Help'];

/** A collapsible blue group in the left-hand task pane. */
function PaneSection({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={`pane-section ${open ? '' : 'is-collapsed'}`}>
      <h3><button aria-expanded={open} onClick={() => setOpen(current => !current)}><span>{title}</span><i aria-hidden="true" /></button></h3>
      {open && <div className="pane-section-body">{children}</div>}
    </section>
  );
}

/** Windows Explorer chrome: menu bar, toolbar, address bar, task pane and status bar. */
export default function Explorer({ windowId, title, path, status, project, children }: Props) {
  const { open, close } = useDesktop();
  const [pane, setPane] = useState(true);
  const [menu, setMenu] = useState<MenuName | null>(null);
  const [help, setHelp] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuBar = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!menu) return;
    function dismiss(event: PointerEvent) {
      if (!menuBar.current?.contains(event.target as Node)) setMenu(null);
    }
    window.addEventListener('pointerdown', dismiss);
    return () => window.removeEventListener('pointerdown', dismiss);
  }, [menu]);

  function choose(action: () => void) {
    setMenu(null);
    action();
  }

  function goUp() {
    if (project) open('projects');
    close(windowId);
  }

  async function copyLink() {
    if (!project) return;
    try {
      await navigator.clipboard.writeText(`${location.origin}/#projects/${project.id}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false); // Clipboard access can be denied; the address bar still works.
    }
  }

  return (
    <div className="explorer">
      <nav ref={menuBar} className="menu-bar" aria-label={`${title} menu`}>
        {MENUS.map(name => (
          <div className="menu-bar-item" key={name}>
            <button aria-haspopup="menu" aria-expanded={menu === name} onClick={() => setMenu(menu === name ? null : name)} onPointerEnter={() => { if (menu) setMenu(name); }}>{name}</button>
            {menu === name && (
              <div className="menu-popup" role="menu">
                {name === 'File' && <>
                  {project && <button role="menuitem" onClick={() => choose(() => void copyLink())}>Copy Link to This Project</button>}
                  <button role="menuitem" onClick={() => choose(() => open('cv'))}>Open My CV</button>
                  <div className="menu-separator" role="separator" />
                  <button role="menuitem" onClick={() => choose(() => close(windowId))}>Close</button>
                </>}
                {name === 'View' && <button role="menuitemcheckbox" aria-checked={pane} onClick={() => choose(() => setPane(current => !current))}><span className="menu-check" aria-hidden="true">{pane ? '✓' : ''}</span>Task Pane</button>}
                {name === 'Tools' && <button role="menuitem" onClick={() => choose(() => open('settings'))}>Display Properties…</button>}
                {name === 'Help' && <>
                  <button role="menuitem" onClick={() => choose(() => setHelp(true))}>Using This Desktop</button>
                  <button role="menuitem" onClick={() => choose(() => open('skills'))}>About {profile.firstName}</button>
                </>}
              </div>
            )}
          </div>
        ))}
        <span className="menu-bar-flag" aria-hidden="true"><Icon name="windows" size={20} /></span>
      </nav>

      <div className="tool-bar">
        <button className="tool-back" onClick={goUp}><span className="tool-arrow" aria-hidden="true" />Back</button>
        <button className="tool-up" onClick={goUp} aria-label="Up one level" title="Up"><span className="tool-folder-up" aria-hidden="true" /></button>
        <span className="tool-divider" aria-hidden="true" />
        <button onClick={() => open('msn')}><Icon name="msn" size={22} />Contact</button>
        <button onClick={() => setPane(current => !current)} aria-pressed={pane}><Icon name="folder" size={22} />Folders</button>
      </div>

      <div className="address-bar">
        <span>Address</span>
        <div className="address-field"><Icon name="folder" size={16} /><span>C:\Atlas\{path}</span></div>
        <button className="address-go" onClick={() => open('projects')} aria-label="Go to My Projects"><span aria-hidden="true" />Go</button>
      </div>

      {help && (
        <div className="info-bar" role="status">
          Double-click desktop icons to open them. Drag a title bar to move a window and its edges to resize it; minimised windows wait on the taskbar. On touch screens, tap once.
          <button onClick={() => setHelp(false)} aria-label="Dismiss help">×</button>
        </div>
      )}

      <div className={`explorer-main ${pane ? '' : 'is-wide'}`}>
        {pane && (
          <aside className="task-pane" aria-label="Tasks and places">
            <PaneSection title={project ? 'Project Tasks' : 'Portfolio Tasks'}>
              {project?.links.map(link => (
                <a key={link.url} href={link.url} target="_blank" rel="noreferrer"><Icon name="computer" size={16} />{link.label}</a>
              ))}
              {project && <button onClick={() => void copyLink()}><Icon name="document" size={16} />{copied ? 'Link copied' : 'Copy link to this project'}</button>}
              <button onClick={() => open('cv')}><Icon name="document" size={16} />View my CV</button>
              <button onClick={() => open('msn')}><Icon name="msn" size={16} />Send me a message</button>
            </PaneSection>
            <PaneSection title="Other Places">
              <button onClick={() => open('projects')}><Icon name="folder" size={16} />My Projects</button>
              <button onClick={() => open('experience')}><Icon name="folder" size={16} />Experience</button>
              <button onClick={() => open('education')}><Icon name="folder" size={16} />Education &amp; Training</button>
              <button onClick={() => open('skills')}><Icon name="computer" size={16} />My Skills</button>
            </PaneSection>
            <PaneSection title="Details">
              <p className="pane-details">
                <strong>{project ? project.title : title}</strong>
                {project
                  ? <><span>{project.category}</span><span>Built with {project.technologies.join(', ')}</span></>
                  : <><span>{profile.name}</span><span>{profile.focus}</span><span>{profile.location}</span></>}
              </p>
            </PaneSection>
          </aside>
        )}
        <div className="explorer-content">{children}</div>
      </div>

      <footer className="status-bar"><span>{status}</span><span><Icon name="computer" size={14} />My Computer</span></footer>
    </div>
  );
}
