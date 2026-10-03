import { useRef, useState, type FormEvent } from 'react';
import { profile } from '../data/portfolio';
import Icon from '../components/Icon';

type Sent = {text: string; name: string};
export default function Messenger() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState<Sent[]>([]);
  const [showForm, setShowForm] = useState(true);
  const startedAt = useRef(Date.now());
  const request = useRef({id: crypto.randomUUID(), signature: ''});
  const website = useRef<HTMLInputElement>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(sending) return;
    if(message.trim().length < 10) {setError('Please write at least 10 characters.'); return;}
    const signature = JSON.stringify([name.trim(),email.trim(),message.trim()]);
    if(request.current.signature !== signature) request.current = {id: crypto.randomUUID(),signature};
    setSending(true); setError('');
    try {
      const response = await fetch('/api/contact', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:name.trim(),email:email.trim(),message:message.trim(),website:website.current?.value ?? '',startedAt:startedAt.current,requestId:request.current.id}),signal:AbortSignal.timeout(20000)});
      const data = await response.json().catch(() => null) as {ok?: boolean;error?: string} | null;
      if(!response.ok || !data?.ok) throw new Error(data?.error ?? 'Messaging is unavailable right now. Please try again or email Atlas directly.');
      setSent(items => [...items,{name:name.trim(),text:message.trim()}]); setMessage('');
      request.current = {id:crypto.randomUUID(),signature:''};
    } catch(err) {setError(err instanceof Error && err.name !== 'TimeoutError' ? err.message : 'The connection timed out. Your message is still here; please try again.');}
    finally {setSending(false);}
  }
  return <div className="msn-app">
    <div className="msn-top"><div className="msn-wordmark"><Icon name="msn" size={34}/><span>msn<strong>Messenger</strong></span></div><span className="msn-butterfly">Personal</span></div>
    <div className="msn-profile"><div className="msn-avatar"><Icon name="user" size={48}/></div><div><h1>Atlas Coşan</h1><span>Backend engineering & AI</span><p>Leave a message. I’ll reply by email.</p></div></div>
    <div className="msn-contact-heading"><span>Contacts (1)</span><button onClick={() => setShowForm(!showForm)} aria-expanded={showForm}>{showForm ? '⌃' : '⌄'}</button></div>
    <button className="msn-contact" onClick={() => setShowForm(true)}><Icon name="msn" size={23}/><span>Atlas Deha Coşan <small>(Leave a message)</small></span><span>›</span></button>
    {showForm && <><p className="msn-delivery-note"><Icon name="mail" size={16}/>Your message goes to Atlas’s email. He’ll reply there.</p>{sent.length > 0 && <section className="msn-sent-history" role="log" aria-label="Sent messages" aria-live="polite"><h2>Sent messages</h2>{sent.map((item,index) => <div className="msn-sent-message" key={index}><strong>{item.name} says:</strong><p>{item.text}</p><span>Accepted for email delivery.</span></div>)}</section>}
      <form className="msn-form" onSubmit={submit}><div className="msn-identity"><label>Your name<input autoComplete="name" maxLength={80} value={name} onChange={e => setName(e.target.value)} required placeholder="Your name"/></label><label>Your email<input type="email" autoComplete="email" maxLength={254} value={email} onChange={e => setEmail(e.target.value)} required placeholder="you@example.com"/></label></div>
        <label className="honeypot" aria-hidden="true">Website<input ref={website} tabIndex={-1} autoComplete="off" name="website"/></label>
        <label className="msn-message-label">Your message<textarea maxLength={4000} minLength={10} value={message} onChange={e => setMessage(e.target.value)} required placeholder="Hi Atlas, I’d love to talk about…" rows={3}/></label>
        {error && <p className="msn-error" role="alert">{error}</p>}
        <div className="msn-send-row"><span>No account needed.</span><button className="xp-button" type="submit" disabled={sending}>{sending ? 'Sending…' : 'Send'}</button></div>
      </form></>}
    <footer className="msn-footer"><a href={`mailto:${profile.email}`}>Email directly</a><span>MSN Messenger</span></footer>
  </div>;
}
