import { useRef, useState, type FormEvent } from 'react';
import { profile } from '../data/portfolio';
import { sound } from '../lib/sound';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

type Sent = { text: string; name: string };

const MINIMUM_LENGTH = 10;
const MAXIMUM_LENGTH = 4000;

/**
 * MSN Messenger as a contact form. It posts to /api/contact, which forwards
 * the message by email; nothing here pretends to be a live chat.
 */
export default function Messenger() {
  const { nudge, open } = useDesktop();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<Sent[]>([]);
  const [showForm, setShowForm] = useState(true);
  const startedAt = useRef(Date.now());
  // One id per distinct message, so a retry of the same text is idempotent server-side.
  const request = useRef({ id: crypto.randomUUID(), signature: '' });
  const website = useRef<HTMLInputElement>(null);

  function fail(text: string) {
    setError(text);
    sound.play('error');
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending) return;
    if (message.trim().length < MINIMUM_LENGTH) {
      fail(`Please write at least ${MINIMUM_LENGTH} characters.`);
      return;
    }
    const signature = JSON.stringify([name.trim(), email.trim(), message.trim()]);
    if (request.current.signature !== signature) request.current = { id: crypto.randomUUID(), signature };
    setSending(true);
    setError('');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          message: message.trim(),
          website: website.current?.value ?? '',
          startedAt: startedAt.current,
          requestId: request.current.id,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      const data = await response.json().catch(() => null) as { ok?: boolean; error?: string } | null;
      if (!response.ok || !data?.ok) throw new Error(data?.error ?? 'Messaging is unavailable right now. Please try again or email Atlas directly.');
      setSent(items => [...items, { name: name.trim(), text: message.trim() }]);
      setMessage('');
      request.current = { id: crypto.randomUUID(), signature: '' };
      sound.play('send');
    } catch (reason) {
      fail(reason instanceof Error && reason.name !== 'TimeoutError' ? reason.message : 'The connection timed out. Your message is still here; please try again.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="msn">
      <div className="msn-top">
        <div className="msn-wordmark"><Icon name="msn" size={34} /><span>msn<strong>Messenger</strong></span></div>
        <span className="msn-status"><i aria-hidden="true" />Online</span>
      </div>
      <div className="msn-profile">
        <div className="msn-avatar"><Icon name="user" size={48} /></div>
        <div>
          <h1>Atlas Coşan</h1>
          <span>{profile.focus}</span>
          <p>Leave a message. I’ll reply by email.</p>
        </div>
      </div>
      <div className="msn-contacts">
        <span>Online (2)</span>
        <button onClick={() => setShowForm(current => !current)} aria-expanded={showForm} aria-label={showForm ? 'Hide the message form' : 'Show the message form'}><i aria-hidden="true" /></button>
      </div>
      <button className="msn-contact is-online" onClick={() => open('chat')}>
        <i className="msn-dot" aria-hidden="true" /><span>atlascosan26 <small>~*~ chess n beats ~*~ (AI, from 2006)</small></span><span aria-hidden="true">›</span>
      </button>
      <button className="msn-contact" onClick={() => setShowForm(true)}>
        <Icon name="msn" size={22} /><span>{profile.name} <small>(Leave a message)</small></span><span aria-hidden="true">›</span>
      </button>
      {showForm && <>
        <p className="msn-note"><Icon name="mail" size={16} />Your message goes to Atlas’s email. He’ll reply there.</p>
        {sent.length > 0 && (
          <section className="msn-history" role="log" aria-label="Sent messages" aria-live="polite">
            <h2>Sent messages</h2>
            {sent.map((item, index) => (
              <div className="msn-message" key={index}><strong>{item.name} says:</strong><p>{item.text}</p><span>Accepted for email delivery.</span></div>
            ))}
          </section>
        )}
        <form className="msn-form" onSubmit={submit}>
          <div className="msn-identity">
            <label>Your name<input autoComplete="name" maxLength={80} value={name} onChange={event => setName(event.target.value)} required placeholder="Your name" /></label>
            <label>Your email<input type="email" autoComplete="email" maxLength={254} value={email} onChange={event => setEmail(event.target.value)} required placeholder="you@example.com" /></label>
          </div>
          <label className="honeypot" aria-hidden="true">Website<input ref={website} tabIndex={-1} autoComplete="off" name="website" /></label>
          <div className="msn-compose-bar">
            <button type="button" onClick={() => nudge('msn')} title="Send a nudge"><span className="msn-nudge-glyph" aria-hidden="true" />Nudge</button>
            <span>{message.length} / {MAXIMUM_LENGTH}</span>
          </div>
          <label className="msn-compose">
            <span className="sr-only">Your message</span>
            <textarea maxLength={MAXIMUM_LENGTH} minLength={MINIMUM_LENGTH} value={message} onChange={event => setMessage(event.target.value)} required placeholder="Hi Atlas, I’d love to talk about…" rows={3} />
          </label>
          {error && <p className="msn-error" role="alert">{error}</p>}
          <div className="msn-send">
            <span>No account needed.</span>
            <button className="xp-button is-default" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send'}</button>
          </div>
        </form>
      </>}
      <footer className="msn-footer"><a href={`mailto:${profile.email}`}>Email directly</a><span>MSN Messenger</span></footer>
    </div>
  );
}
