import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { AppId } from '../data/apps';
import { profile, projects } from '../data/portfolio';

const commands: Record<string, AppId> = {projects:'projects',experience:'experience',education:'education',skills:'skills',contact:'msn',cv:'cv',mail:'mail'};
export default function Terminal({open}: {open:(id:AppId)=>void}) {
  const [lines,setLines] = useState(['Atlas Personal Computer [Version 2026.10]','Welcome. Type help to see available commands.','']);
  const [input,setInput] = useState('');
  const [history,setHistory] = useState<string[]>([]);
  const [historyIndex,setHistoryIndex] = useState(-1);
  const body = useRef<HTMLDivElement>(null);
  const prompt = useRef<HTMLInputElement>(null);
  useEffect(() => {body.current?.scrollTo(0,body.current.scrollHeight);},[lines]);
  function run(event:FormEvent) {
    event.preventDefault(); const raw = input.trim(); setInput('');
    if(!raw) {setLines(l => [...l,'C:\\Atlas>']); return;}
    const command = raw.toLowerCase(); setHistory(h => [...h,raw]); setHistoryIndex(-1);
    if(command === 'clear' || command === 'cls') {setLines([]); return;}
    let result: string[];
    if(command === 'help') result = ['Available commands:','  about        A little about Atlas','  projects     Open My Projects','  experience   Open Experience','  education    Open Education & Training','  skills       Open My Skills','  contact      Open MSN Messenger','  cv           Open my CV','  github       Open my GitHub profile','  linkedin     Open my LinkedIn profile','  dir          List this desktop’s folders','  clear        Clear the screen'];
    else if(command === 'about') result = [profile.name, profile.intro, profile.location,profile.availability];
    else if(command === 'dir') result = [' Directory of C:\\Atlas','',...Object.keys(commands).map(c => ` <DIR>    ${c}`),'',`${projects.length} selected projects`];
    else if(command === 'github' || command === 'linkedin') {window.open(profile[command],'_blank','noopener,noreferrer'); result = ['Opening your browser…'];}
    else if(commands[command]) {open(commands[command]); result = [`Opening ${command}…`];}
    else result = [`'${raw}' is not a recognized portfolio command. Type help.`];
    setLines(l => [...l,`C:\\Atlas>${raw}`,...result,'']);
  }
  function key(event:KeyboardEvent<HTMLInputElement>) {
    if(event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const next = event.key === 'ArrowUp' ? Math.min(history.length-1,historyIndex+1) : Math.max(-1,historyIndex-1);
    setHistoryIndex(next); setInput(next >= 0 ? history[history.length-1-next] : '');
  }
  return <div className="terminal" ref={body} onClick={() => prompt.current?.focus()}><div className="terminal-output" role="log" aria-label="Command output">{lines.map((line,i) => <div key={i}>{line || '\u00a0'}</div>)}</div><form onSubmit={run} className="terminal-prompt"><label htmlFor="command-input">C:\Atlas&gt;</label><input ref={prompt} id="command-input" aria-label="Portfolio command" value={input} onChange={e => setInput(e.target.value)} onKeyDown={key} autoComplete="off" spellCheck={false}/></form></div>;
}
