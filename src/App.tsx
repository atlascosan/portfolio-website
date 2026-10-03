import { useCallback, useEffect, useReducer, useRef, useState, type KeyboardEvent } from 'react';
import { apps, desktopApps, type AppId } from './data/apps';
import { desktopConfig } from './data/desktop';
import { profile, projects } from './data/portfolio';
import { projectFromHash, windowReducer, type Viewport } from './lib/windows';
import { prepareDesktopSplash } from './lib/startup';
import Window from './components/Window';
import Icon from './components/Icon';
import Mailbox from './apps/Mailbox';
import Messenger from './apps/Messenger';
import Terminal from './apps/Terminal';
import Minesweeper from './apps/Minesweeper';
import { Education, Experience, Explorer, ProjectDetail, Projects, Skills } from './apps/ContentViews';
import CV from './apps/CV';

type Settings = {reducedMotion: boolean};
function loadSettings():Settings {try {const saved = JSON.parse(localStorage.getItem('atlas-xp-settings') ?? '{}'); return {reducedMotion: saved.reducedMotion ?? matchMedia('(prefers-reduced-motion: reduce)').matches};} catch {return {reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches};}}
function measure():Viewport {return {width:window.innerWidth,height:Math.max(180,window.innerHeight - (window.innerWidth < 640 ? 44 : 38))};}

export default function App() {
  const [settings,setSettings] = useState(loadSettings);
  const [viewport,setViewport] = useState(measure);
  const [windows,dispatch] = useReducer(windowReducer,[]);
  const [selected,setSelected] = useState<AppId|null>(null);
  const [startOpen,setStartOpen] = useState(false);
  const [clock,setClock] = useState(new Date());
  const [power,setPower] = useState(false);
  const [tooltip,setTooltip] = useState(false);
  const startRef = useRef<HTMLButtonElement>(null);
  const initialized = useRef(false);
  const active = [...windows].reverse().find(w => !w.minimized)?.id;

  useEffect(() => prepareDesktopSplash(settings.reducedMotion), [settings.reducedMotion]);

  const open = useCallback((id:AppId) => {
    dispatch({type:'open',id,viewport:measure()}); setStartOpen(false);
    if(id.startsWith('project:')) {
      const hash = `#projects/${id.slice(8)}`;
      if(location.hash !== hash) history.pushState(null,'',hash);
    }
  },[]);

  useEffect(() => {
    function resize() {const v = measure(); setViewport(v); dispatch({type:'viewport',viewport:v});}
    window.addEventListener('resize',resize); const timer = setInterval(() => setClock(new Date()),30000);
    return () => {window.removeEventListener('resize',resize);clearInterval(timer);};
  },[]);
  useEffect(() => {try {localStorage.setItem('atlas-xp-settings',JSON.stringify(settings));} catch {/* Private browsing may restrict storage. */}},[settings]);
  useEffect(() => {
    if(initialized.current) return;
    initialized.current = true;
    const project = projectFromHash(location.hash);
    open(project ?? 'mail');
  },[open]);
  useEffect(() => {
    function hashChange() {const id = projectFromHash(location.hash); if(id) open(id);}
    window.addEventListener('hashchange',hashChange);window.addEventListener('popstate',hashChange);
    return () => {window.removeEventListener('hashchange',hashChange);window.removeEventListener('popstate',hashChange);};
  },[open]);
  useEffect(() => {
    function shortcuts(event:globalThis.KeyboardEvent) {
      if(event.key === 'Escape') {setStartOpen(false);setPower(false);}
      if(event.altKey && event.key === 'F4' && active) {event.preventDefault();close(active);}
    }
    window.addEventListener('keydown',shortcuts);return () => window.removeEventListener('keydown',shortcuts);
  },[active]);
  function resetDesktop() {
    for(const win of windows) dispatch({type:'close',id:win.id});
    history.replaceState(null,'',location.pathname + location.search);
    setStartOpen(false);setPower(false);setSelected(null);open('mail');
  }
  function close(id:AppId) {
    dispatch({type:'close',id});
    if(id.startsWith('project:') && location.hash === `#projects/${id.slice(8)}`) history.replaceState(null,'',location.pathname + location.search);
  }
  function iconKeys(event:KeyboardEvent<HTMLButtonElement>,index:number) {
    if(!['ArrowDown','ArrowUp','ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const delta = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
    const next = (index + delta + desktopApps.length) % desktopApps.length;
    document.querySelector<HTMLButtonElement>(`[data-desktop-index="${next}"]`)?.focus();setSelected(desktopApps[next].id);
  }

  function content(id:AppId) {
    const props = {open,close:() => close(id)};
    if(id === 'mail') return <Mailbox {...props}/>;
    if(id === 'msn') return <Messenger/>;
    if(id === 'terminal') return <Terminal open={open}/>;
    if(id === 'minesweeper') return <Minesweeper/>;
    if(id === 'cv') return <CV/>;
    if(id === 'settings') return <div className="control-panel"><div className="folder-heading"><div><span className="content-eyebrow">MAKE YOURSELF AT HOME</span><h1>Desktop preferences.</h1></div><Icon name="computer" size={48}/></div><fieldset><legend>Appearance</legend><label><input type="checkbox" checked={settings.reducedMotion} onChange={e => setSettings(s=>({...s,reducedMotion:e.target.checked}))}/>Reduce animations</label></fieldset><p>Your preferences are saved on this device.</p><button className="xp-button" onClick={() => setSettings({reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches})}>Restore defaults</button><div className="system-info"><Icon name="windows" size={28}/><div><strong>Atlas Personal Computer</strong><span>Windows XP inspired · Portfolio edition</span></div></div></div>;
    if(id.startsWith('project:')) {const project = projects.find(p=>p.id === id.slice(8));return project ? <Explorer {...props} title={project.shortTitle} count="Project case study" project><ProjectDetail project={project}/></Explorer> : null;}
    return <Explorer {...props} title={apps[id]?.title ?? 'My Documents'} count={id === 'projects' ? '4 objects' : 'Ready'}>{id === 'projects' ? <Projects open={open}/> : id === 'experience' ? <Experience/> : id === 'education' ? <Education/> : <Skills/>}</Explorer>;
  }

  return <main className={`desktop ${settings.reducedMotion ? 'reduce-motion' : ''}`} style={{backgroundImage:`url(${desktopConfig.wallpaper})`}} onPointerDown={event => {if(event.target === event.currentTarget) {setSelected(null);setStartOpen(false);}}}>
    <h1 className="sr-only">Atlas Deha Coşan — Backend and AI engineering portfolio</h1>
    <div className="desktop-icons" aria-label="Desktop shortcuts">{desktopApps.map((app,index) => <button key={app.id} className={`desktop-icon ${selected === app.id ? 'selected' : ''}`} data-desktop-index={index} onFocus={() => setSelected(app.id)} onClick={event => {setSelected(app.id);setStartOpen(false);if(viewport.width < 640 || matchMedia('(pointer: coarse)').matches || event.detail === 0) open(app.id);}} onDoubleClick={() => open(app.id)} onKeyDown={event => iconKeys(event,index)} aria-label={`Open ${app.label}`}><Icon name={app.icon} size={48}/><span>{app.label}</span></button>)}</div>
    <div className="desktop-signature" aria-hidden="true"><strong>Atlas’s desktop</strong><span>Backend engineering & AI</span></div>
    {windows.map((win,index) => <Window key={win.id} window={win} viewport={viewport} active={active === win.id} zIndex={100+index} dispatch={dispatch} onClose={() => close(win.id)}>{content(win.id)}</Window>)}
    {startOpen && <><button className="start-dismiss" aria-label="Close Start menu" onClick={() => {setStartOpen(false);startRef.current?.focus();}}/><nav className="start-menu" aria-label="Start menu"><header><div><Icon name="user" size={44}/></div><strong>{profile.name}</strong></header><div className="start-menu-columns"><div className="start-left"><a href={profile.linkedin} target="_blank" rel="noreferrer"><Icon name="computer" size={35}/><span><strong>Internet</strong><small>My LinkedIn profile</small></span></a><button onClick={() => open('mail')}><Icon name="mail" size={35}/><span><strong>E-mail</strong><small>Outlook Express</small></span></button><div className="start-separator"/><button onClick={() => open('msn')}><Icon name="msn" size={32}/><span>MSN Messenger</span></button><button onClick={() => open('terminal')}><Icon name="terminal" size={32}/><span>Command Prompt</span></button><button onClick={() => open('minesweeper')}><Icon name="minesweeper" size={32}/><span>Games<small>Minesweeper</small></span></button><div className="start-separator"/><a href={profile.github} target="_blank" rel="noreferrer"><Icon name="folder" size={28}/><span>My GitHub ↗</span></a></div><div className="start-right">{desktopApps.slice(0,5).map(app => <button key={app.id} onClick={() => open(app.id)}><Icon name={app.icon} size={24}/><strong>{app.label}</strong></button>)}<div className="start-separator"/><button onClick={() => open('settings')}><Icon name="computer" size={26}/><span>Control Panel</span></button><button onClick={() => {setStartOpen(false);setTooltip(true);setTimeout(()=>setTooltip(false),6000);}}><span className="start-help-icon">?</span><span>Help and Support</span></button></div></div><footer><button onClick={resetDesktop}><span className="logout-symbol">↪</span>Reset Desktop</button><button onClick={() => {setStartOpen(false);setPower(true);}}><span className="power-symbol">⏻</span>Turn Off Computer</button></footer></nav></>}
    {tooltip && <div className="xp-notification" role="status"><button aria-label="Dismiss help" onClick={()=>setTooltip(false)}>×</button><strong>Welcome to your desktop</strong><p>Double-click a folder to open it. Minimized windows are on the taskbar. On your phone, just tap.</p></div>}
    {power && <div className="power-overlay"><section role="dialog" aria-modal="true" aria-label="Turn off computer" className="power-dialog"><header>Turn off computer <Icon name="windows" size={25}/></header><div><button onClick={resetDesktop}><span className="power-symbol">⏻</span>Reset desktop</button><button onClick={() => {resetDesktop();}}><span className="restart-symbol">↻</span>Restart</button></div><footer><button className="xp-button" onClick={()=>setPower(false)}>Cancel</button></footer></section></div>}
    <footer className="taskbar"><button ref={startRef} className={`start-button ${startOpen ? 'is-open' : ''}`} aria-label="Start menu" aria-expanded={startOpen} onClick={()=>setStartOpen(!startOpen)}><Icon name="windows" size={25}/><span>start</span></button><div className="quick-launch"><button aria-label="Show desktop" title="Show desktop" onClick={() => {windows.filter(w=>!w.minimized).forEach(w=>dispatch({type:'minimize',id:w.id}));setStartOpen(false);}}><Icon name="computer" size={19}/></button><button aria-label="Open MSN Messenger" title="MSN Messenger" onClick={()=>open('msn')}><Icon name="msn" size={19}/></button></div><div className="taskbar-apps">{windows.map(win => <button key={win.id} className={active === win.id && !win.minimized ? 'active-task' : ''} aria-label={`${win.minimized ? 'Restore' : 'Focus'} ${win.title}`} onClick={()=>dispatch({type:active===win.id && !win.minimized ? 'minimize':'focus',id:win.id})}><Icon name={win.icon} size={18}/><span>{win.title}</span></button>)}</div><div className="system-tray"><button aria-label="Open mailbox" title="Outlook Express" onClick={()=>open('mail')}><Icon name="mail" size={18}/></button><time dateTime={clock.toISOString()} title={clock.toLocaleDateString('en-GB',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}>{clock.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</time></div></footer>
  </main>;
}

