import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from 'react';
import { chatStore, greet, PICKER, poke, receiveNudge, segments, send, MAX_MESSAGES, type Line } from '../lib/msn';
import { sound } from '../lib/sound';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

/** Nudge him if the visitor has said nothing for this long after his last line. */
const IDLE_NUDGE_MS = 50_000;

function Text({ text }: { text: string }) {
  return <>{segments(text).map((part, index) => part.emoticon
    ? <span key={index} className="emoticon" role="img" aria-label={part.text} title={part.text}>{part.emoticon}</span>
    : <span key={index}>{part.text}</span>)}</>;
}

function LineView({ line, previous }: { line: Line; previous?: Line }) {
  if (line.from === 'system' || line.nudge) return <p className={`chat-system ${line.nudge ? 'is-nudge' : ''}`}>{line.text}</p>;
  // Consecutive lines from the same person share one "says:" header, as on MSN.
  const header = !previous || previous.from !== line.from || Boolean(previous.nudge);
  return (
    <div className={`chat-line from-${line.from}`}>
      {header && <span className="chat-says">{line.from === 'atlas' ? 'atlascosan26' : 'You'} says:</span>}
      <p><Text text={line.text} /></p>
    </div>
  );
}

/** A one-to-one MSN conversation window with atlascosan26. */
export default function Chat() {
  const { open, nudge } = useDesktop();
  const state = useSyncExternalStore(chatStore.subscribe, chatStore.get);
  const [draft, setDraft] = useState('');
  const [picker, setPicker] = useState(false);
  const [elapsedRetryAt, setElapsedRetryAt] = useState(0);
  const log = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const hooks = useRef({
    onMessage: () => sound.play('message'),
    onNudge: () => nudge('chat'),
  });
  hooks.current.onNudge = () => nudge('chat');

  useEffect(() => {
    void greet(hooks.current);
    input.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: 'smooth' });
  }, [state.lines.length, state.typing]);

  useEffect(() => {
    if (!state.retryAt) return;
    const timer = window.setTimeout(() => setElapsedRetryAt(state.retryAt), Math.max(0, state.retryAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [state.retryAt]);
  const coolingDown = state.retryAt > elapsedRetryAt;

  // If the visitor goes quiet after his message, he nudges once.
  const last = state.lines[state.lines.length - 1];
  useEffect(() => {
    if (!last || last.from !== 'atlas' || state.busy) return;
    const timer = window.setTimeout(() => void poke(hooks.current), IDLE_NUDGE_MS);
    return () => window.clearTimeout(timer);
  }, [last, state.busy]);

  const submit = useCallback((event?: FormEvent) => {
    event?.preventDefault();
    if (!draft.trim() || state.busy || coolingDown || state.presence === 'signed-out') return;
    sound.play('send');
    void send(draft, hooks.current);
    setDraft('');
    setPicker(false);
  }, [draft, state.busy, state.presence, coolingDown]);

  function keys(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  function sendNudge() {
    nudge('chat');
    void receiveNudge(hooks.current);
  }

  function insert(code: string) {
    setDraft(current => `${current}${current && !current.endsWith(' ') ? ' ' : ''}${code} `);
    setPicker(false);
    input.current?.focus();
  }

  const lastReceived = [...state.lines].reverse().find(line => line.from === 'atlas' && !line.nudge);
  const presence = state.presence === 'online' ? 'Online' : 'Offline';
  const disabled = state.presence === 'signed-out';
  const remaining = MAX_MESSAGES - state.sent;
  const stamp = lastReceived
    ? `Last message received at ${new Date(lastReceived.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} on ${new Date(lastReceived.at).toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' })}/2006.`
    : 'atlascosan26 is online.';

  return (
    <div className="chat">
      <div className="chat-to">
        <span>To:</span>
        <strong>atlascosan26</strong>
        <span className={`chat-presence is-${state.presence}`}><i aria-hidden="true" />{presence}</span>
        <em>~*~ chess n beats ~*~</em>
      </div>
      <p className="chat-disclosure">
        <span className="balloon-info" aria-hidden="true">i</span>
        <span>
          atlascosan26 is an AI character: Atlas at 15, stuck in 2006. Your messages go to an AI service to write his replies, so keep personal details out.{' '}
          <button className="link-button" onClick={() => open('msn')}>Message the real Atlas</button>
        </span>
      </p>
      <div className="chat-main">
        <div className="chat-log" ref={log} role="log" aria-live="polite" aria-label="Conversation">
          {state.lines.map((line, index) => <LineView key={line.id} line={line} previous={state.lines[index - 1]} />)}
          {state.typing && <p className="chat-typing" aria-hidden="true"><span /><span /><span /></p>}
        </div>
        <aside className="chat-pictures" aria-hidden="true">
          <span className="display-picture"><Icon name="user" size={84} /></span>
          <span className="display-picture is-you"><Icon name="msn" size={60} /></span>
        </aside>
      </div>
      <div className="chat-tools">
        <div className="chat-picker-wrap">
          <button type="button" aria-expanded={picker} aria-label="Insert an emoticon" title="Emoticons" onClick={() => setPicker(current => !current)}>🙂<i aria-hidden="true" /></button>
          {picker && (
            <div className="chat-picker" role="menu">
              {PICKER.map(code => <button key={code} type="button" role="menuitem" title={code} aria-label={code} onClick={() => insert(code)}><Text text={code} /></button>)}
            </div>
          )}
        </div>
        <button type="button" onClick={sendNudge} disabled={disabled} title="Send a nudge"><span className="msn-nudge-glyph" aria-hidden="true" />Nudge</button>
        {remaining <= 5 && remaining > 0 && <span className="chat-remaining">{remaining} messages left this visit</span>}
      </div>
      <form className="chat-compose" onSubmit={submit}>
        <label className="sr-only" htmlFor="chat-input">Message to atlascosan26</label>
        <textarea
          id="chat-input"
          ref={input}
          value={draft}
          maxLength={400}
          disabled={disabled}
          placeholder={disabled ? 'atlascosan26 is offline.' : 'Type a message…'}
          onChange={event => setDraft(event.target.value)}
          onKeyDown={keys}
        />
        <button className="xp-button is-default" type="submit" disabled={disabled || state.busy || coolingDown || !draft.trim()}>Send</button>
      </form>
      <footer className="status-bar"><span role="status">{state.typing ? 'atlascosan26 is writing a message…' : stamp}</span></footer>
    </div>
  );
}
