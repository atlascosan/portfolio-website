import { useLocale } from '../lib/i18n';
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { AppId } from '../data/apps';
import { projects as originalProjects, site } from '../data/portfolio';
import { localizedPortfolio, usePortfolio } from '../data/localizedPortfolio';
import { translate } from '../lib/i18n';
import type { Locale } from '../lib/locale';
import { isWallpaperMode, WALLPAPER_LABELS, WALLPAPER_MODES } from '../lib/sky';
import { sound } from '../lib/sound';
import { useDesktop, type DesktopApi } from '../shell/context';

const PROMPT = 'C:\\Atlas>';

/** Commands that simply open a window. */
const WINDOWS: Record<string, AppId> = {
  projects: 'projects', experience: 'experience', education: 'education', skills: 'skills',
  contact: 'msn', msn: 'msn', cv: 'cv', mail: 'mail', minesweeper: 'minesweeper', settings: 'settings',
  solitaire: 'solitaire', chess: 'chess', chat: 'chat', doom: 'doom', freedoom: 'doom',
};

const HELP = [
  'Available commands:',
  '  about            A little about Atlas',
  '  projects         Open My Projects',
  '  open <project>   Open a case study, e.g. open orbeatz',
  '  experience       Open Experience',
  '  education        Open Education & Training',
  '  skills           Open System Properties',
  '  cv               Open my CV',
  '  contact          Open MSN Messenger',
  '  github, linkedin Open my profiles',
  '  dir, tree        List what is on this desktop',
  '  systeminfo       Summarise this machine and its owner',
  '  wallpaper <name> auto | dawn | day | golden | dusk | night | photo',
  '  sound on|off     Switch interface sounds',
  '  crt on|off       Switch the CRT monitor effect',
  '  doom, chess, solitaire, minesweeper   Play a game',
  '  chat             Talk to atlascosan26 on MSN',
  '  date, time, ver, whoami, echo <text>',
  '  cls              Clear the screen',
  '  exit             Close this window',
  '',
  'Tip: Tab completes a command, and the arrow keys recall earlier ones.',
];

const COMPLETIONS = [
  ...Object.keys(WINDOWS), 'about', 'help', 'open', 'github', 'linkedin', 'dir', 'tree', 'systeminfo',
  'wallpaper', 'sound', 'crt', 'date', 'time', 'ver', 'whoami', 'echo', 'cls', 'clear', 'exit',
];

function tree({ projects, experiences, education }: typeof localizedPortfolio.en, t: ReturnType<typeof useLocale>['t']): string[] {
  const lines = ['C:\\ATLAS'];
  const folders: [string, string[]][] = [
    [t('My Projects'), projects.map(project => project.shortTitle)],
    [t('Experience'), experiences.map(entry => entry.organization)],
    [t('Education & Training'), education.map(entry => entry.organization)],
  ];
  folders.forEach(([name, children], index) => {
    const last = index === folders.length - 1;
    lines.push(`${last ? '└───' : '├───'}${name}`);
    children.forEach((child, childIndex) => lines.push(`${last ? '    ' : '│   '}${childIndex === children.length - 1 ? '└───' : '├───'}${child}`));
  });
  return lines;
}

/** Interpret one line. Pure apart from the desktop actions it asks for. */
function execute(raw: string, desktop: DesktopApi, locale: Locale, formatLocale: string, data: typeof localizedPortfolio.en): string[] {
  const { profile, projects, education, skills } = data;
  const t = (text: string, values?: Record<string, string | number>) => translate(locale, text, values);
  const [name, ...rest] = raw.trim().split(/\s+/);
  const command = name.toLowerCase();
  const argument = rest.join(' ');
  const now = new Date();

  if (command === 'help' || command === '?') return HELP.map(line => t(line));
  if (command === 'about') return [profile.name, '', profile.intro, '', profile.location, profile.availability];
  if (command === 'whoami') return [`atlas-pc\\${profile.firstName.toLowerCase()}`];
  if (command === 'ver') return ['', t('Atlas xp [Version {version}]', { version: site.version })];
  if (command === 'date') return [t('The current date is: {date}', { date: now.toLocaleDateString(formatLocale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }) })];
  if (command === 'time') return [t('The current time is: {time}', { time: now.toLocaleTimeString(formatLocale) })];
  if (command === 'echo') return [argument || t('ECHO is on.')];
  if (command === 'tree') return tree(data, t);
  if (command === 'dir') {
    return [t(' Directory of C:\\Atlas'), '', ...['projects', 'experience', 'education', 'skills', 'cv'].map(entry => ` <DIR>          ${entry}`), t('               {count} project(s) inside My Projects', { count: projects.length })];
  }
  if (command === 'systeminfo') {
    return [
      `${t('Host Name:').padEnd(18)}ATLAS-PC`,
      `${t('OS Name:').padEnd(18)}Atlas xp Professional, ${t('Portfolio Edition')}`,
      `${t('OS Version:').padEnd(18)}${site.version}`,
      `${t('Registered Owner:').padEnd(18)}${profile.name}`,
      `${t('Location:').padEnd(18)}${profile.location}`,
      `${t('Focus:').padEnd(18)}${profile.focus}`,
      `${t('Education:').padEnd(18)}${education[0].role}, ${education[0].organization}`,
      ...skills.map(group => `${`${group.group}:`.padEnd(18)}${group.items.join(', ')}`),
      `${t('Status:').padEnd(18)}${profile.availability}`,
    ];
  }
  if (command === 'github' || command === 'linkedin') {
    window.open(profile[command], '_blank', 'noopener,noreferrer');
    return [t('Opening your browser…')];
  }
  if (command === 'open' || command === 'start') {
    const wanted = argument.toLowerCase();
    if (!wanted) return [t('Usage: open <project>'), ...projects.map(project => `  ${project.id}`)];
    const matches = (entry: (typeof projects)[number]) => entry.id === wanted
      || entry.shortTitle.toLocaleLowerCase(formatLocale) === argument.toLocaleLowerCase(formatLocale)
      || entry.title.toLocaleLowerCase(formatLocale).includes(argument.toLocaleLowerCase(formatLocale));
    const project = projects.find(matches) ?? originalProjects.find(matches);
    if (project) {
      desktop.open(`project:${project.id}`);
      return [t('Opening {name}…', { name: t(project.title) })];
    }
    if (WINDOWS[wanted]) {
      desktop.open(WINDOWS[wanted]);
      return [t('Opening {name}…', { name: wanted })];
    }
    return [t("The system cannot find '{name}'. Try: {suggestions}", { name: argument, suggestions: projects.map(entry => entry.id).join(', ') })];
  }
  if (command === 'wallpaper') {
    const wanted = argument.toLowerCase();
    if (!isWallpaperMode(wanted)) return [t('Current: {name}', { name: t(WALLPAPER_LABELS[desktop.settings.wallpaper]) }), t('Usage: wallpaper {modes}', { modes: WALLPAPER_MODES.join(' | ') })];
    desktop.updateSettings({ wallpaper: wanted });
    return [t('Background set to {name}.', { name: t(WALLPAPER_LABELS[wanted]) })];
  }
  if (command === 'sound') {
    const wanted = argument.toLowerCase();
    if (wanted !== 'on' && wanted !== 'off') return [t('Sounds are {state}. Usage: sound on | off', { state: t(desktop.settings.sound ? 'on' : 'off') })];
    desktop.updateSettings({ sound: wanted === 'on' });
    sound.setEnabled(wanted === 'on');
    if (wanted === 'on') sound.play('balloon');
    return [t('Sounds are now {state}.', { state: t(wanted) })];
  }
  if (command === 'crt') {
    const wanted = argument.toLowerCase();
    if (wanted !== 'on' && wanted !== 'off') return [t('The CRT effect is {state}. Usage: crt on | off', { state: t(desktop.settings.crt ? 'on' : 'off') })];
    desktop.updateSettings({ crt: wanted === 'on' });
    return [t('CRT effect {state}.', { state: t(wanted) })];
  }
  if (command === 'exit') {
    desktop.close('terminal');
    return [];
  }
  if (command === 'shutdown') {
    desktop.turnOff();
    return [t('Shutting down…')];
  }
  if (command === 'sudo') return [t('This incident will be reported. (There is no sudo on Atlas xp.)')];
  if (WINDOWS[command]) {
    desktop.open(WINDOWS[command]);
    return [t('Opening {name}…', { name: command })];
  }
  sound.play('error');
  return [t("'{name}' is not recognized as an internal or external command,", { name }), t('operable program or batch file. Type help for a list.')];
}

/** A Command Prompt that speaks portfolio. It runs nothing outside this page. */
export default function Terminal() {
  const { t, locale, formatLocale } = useLocale();
  const portfolio = usePortfolio();
  const desktop = useDesktop();
  const [lines, setLines] = useState([t('Atlas xp [Version {version}]', { version: site.version }), t('(C) Atlas Deha Coşan. Type help to see what this prompt can do.'), '']);
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [cursor, setCursor] = useState(-1);
  const body = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLInputElement>(null);

  useEffect(() => {
    body.current?.scrollTo(0, body.current.scrollHeight);
  }, [lines]);

  useEffect(() => {
    prompt.current?.focus({ preventScroll: true });
  }, []);

  function run(event: FormEvent) {
    event.preventDefault();
    const raw = input.trim();
    setInput('');
    setCursor(-1);
    if (!raw) {
      setLines(current => [...current, PROMPT]);
      return;
    }
    setHistory(current => [...current, raw]);
    if (/^(cls|clear)$/i.test(raw)) {
      setLines([]);
      return;
    }
    const output = execute(raw, desktop, locale, formatLocale, portfolio);
    setLines(current => [...current, `${PROMPT}${raw}`, ...output, '']);
  }

  function keys(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Tab') {
      const typed = input.trimStart().toLowerCase();
      if (!typed || typed.includes(' ')) return;
      const matches = COMPLETIONS.filter(entry => entry.startsWith(typed));
      if (!matches.length) return;
      event.preventDefault();
      if (matches.length === 1) setInput(`${matches[0]} `);
      else setLines(current => [...current, `${PROMPT}${input}`, matches.join('  '), '']);
      return;
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const next = event.key === 'ArrowUp' ? Math.min(history.length - 1, cursor + 1) : Math.max(-1, cursor - 1);
    setCursor(next);
    setInput(next >= 0 ? history[history.length - 1 - next] : '');
  }

  return (
    <div className="terminal" ref={body} onClick={() => { if (!window.getSelection()?.toString()) prompt.current?.focus(); }}>
      <div className="terminal-output" role="log" aria-label={t("Command output")}>
        {lines.map((line, index) => <div key={index}>{line || '\u00a0'}</div>)}
      </div>
      <form onSubmit={run} className="terminal-prompt">
        <label htmlFor="command-input">{PROMPT}</label>
        <input ref={prompt} id="command-input" aria-label={t("Portfolio command")} value={input} onChange={event => setInput(event.target.value)} onKeyDown={keys} autoComplete="off" autoCapitalize="off" spellCheck={false} />
      </form>
    </div>
  );
}
