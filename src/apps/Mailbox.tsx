import { useState, type ReactNode } from 'react';
import { profile } from '../data/portfolio';
import { sound } from '../lib/sound';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

type Message = { id: string; subject: string; received: string; body: ReactNode };

const MESSAGES: Message[] = [
  {
    id: 'welcome',
    subject: 'Welcome to my desktop!',
    received: 'Today',
    body: <>
      <h1>Hello there. Welcome in!</h1>
      <p>I’m Atlas, a Computer Science &amp; Engineering student at Sabancı University in Istanbul. I build backend systems and practical AI tools.</p>
      <p><strong>{profile.availability}</strong></p>
      <p>Open <strong>My Projects</strong> to explore my work. The other desktop folders hold my experience, education, skills, and CV. Say hello through <strong>MSN Messenger</strong>.</p>
      <p className="mail-signature">Thanks for stopping by,<br /><strong>Atlas</strong></p>
    </>,
  },
  {
    id: 'shortcuts',
    subject: 'A few things this desktop can do',
    received: 'Today',
    body: <>
      <h1>This desktop actually works.</h1>
      <p>It is not a screenshot with links on it: there is a window manager underneath, the sounds are synthesised, and the hill outside is drawn live. A few things worth trying:</p>
      <ul>
        <li><strong>The hill keeps your time.</strong> The wallpaper is drawn live and follows your clock, from sunrise to a starry night. Right-click the desktop to change it.</li>
        <li><strong>Command Prompt</strong> understands <code>help</code>, <code>projects</code>, <code>open orbeatz</code>, <code>wallpaper night</code> and more.</li>
        <li><strong>Alt + F4</strong> closes the active window, and windows can be dragged, resized, minimised and maximised.</li>
        <li><strong>Start → Turn Off Computer</strong> really does shut it down. You can turn it back on.</li>
        <li>The speaker in the corner switches on sound, all of it synthesised in your browser.</li>
      </ul>
      <p className="mail-signature">Have a look around,<br /><strong>Atlas</strong></p>
    </>,
  },
];

/** Outlook Express, holding the letters that introduce the portfolio. */
export default function Mailbox() {
  const { open, close } = useDesktop();
  const [folder, setFolder] = useState<'inbox' | 'sent'>('inbox');
  const [folders, setFolders] = useState(true);
  const [selected, setSelected] = useState(MESSAGES[0].id);
  const [read, setRead] = useState<string[]>([MESSAGES[0].id]);
  const [status, setStatus] = useState('');
  const message = MESSAGES.find(entry => entry.id === selected) ?? MESSAGES[0];
  const unread = MESSAGES.length - read.length;

  function select(id: string) {
    setSelected(id);
    setRead(current => (current.includes(id) ? current : [...current, id]));
  }

  function sendReceive() {
    sound.play('balloon');
    setStatus('No new messages — you are up to date.');
    window.setTimeout(() => setStatus(''), 4000);
  }

  return (
    <div className="mail">
      <nav className="menu-bar" aria-label="Mail menu">
        <div className="menu-bar-item"><button onClick={() => close('mail')}>File</button></div>
        <div className="menu-bar-item"><button aria-pressed={folders} onClick={() => setFolders(current => !current)}>View</button></div>
        <div className="menu-bar-item"><button onClick={() => open('msn')}>Message</button></div>
        <span className="menu-bar-flag" aria-hidden="true"><Icon name="windows" size={20} /></span>
      </nav>
      <div className="tool-bar">
        <button onClick={() => open('msn')}><Icon name="document" size={22} />Create Mail</button>
        <button onClick={() => open('msn')}><Icon name="msn" size={22} />Reply</button>
        <span className="tool-divider" aria-hidden="true" />
        <button onClick={sendReceive}><Icon name="mail" size={22} />Send/Recv</button>
        <span className="tool-brand" aria-hidden="true">Outlook<b>Express</b></span>
      </div>
      <div className={`mail-layout ${folders ? '' : 'is-wide'}`}>
        {folders && (
          <aside className="mail-folders" aria-label="Folders">
            <h3>Folders</h3>
            <span className="mail-root"><Icon name="computer" size={16} />Local Folders</span>
            <button className={folder === 'inbox' ? 'is-selected' : ''} onClick={() => setFolder('inbox')}><Icon name="mail" size={16} />Inbox{unread > 0 && <b> ({unread})</b>}</button>
            <button className={folder === 'sent' ? 'is-selected' : ''} onClick={() => setFolder('sent')}><Icon name="folder" size={16} />Sent Items</button>
          </aside>
        )}
        <div className="mail-pane">
          {folder === 'inbox' ? <>
            <div className="mail-list" role="listbox" aria-label="Messages">
              <div className="mail-list-head" aria-hidden="true"><span>From</span><span>Subject</span><span>Received</span></div>
              {MESSAGES.map(entry => (
                <button key={entry.id} role="option" aria-selected={entry.id === selected} className={read.includes(entry.id) ? '' : 'is-unread'} onClick={() => select(entry.id)}>
                  <span><Icon name="mail" size={16} />Atlas Coşan</span><span>{entry.subject}</span><span>{entry.received}</span>
                </button>
              ))}
            </div>
            <div className="mail-envelope">
              <div><span>From:</span><strong>{profile.name}</strong></div>
              <div><span>To:</span><span>You, my visitor</span></div>
              <div><span>Subject:</span><strong>{message.subject}</strong></div>
            </div>
            <article className="letter" key={message.id}>{message.body}</article>
          </> : (
            <div className="mail-empty">
              <Icon name="mail" size={42} />
              <strong>There are no items in this view.</strong>
              <p>Use MSN Messenger to send me a message — it arrives in my real inbox.</p>
              <button className="xp-button" onClick={() => open('msn')}>Open MSN Messenger</button>
            </div>
          )}
        </div>
      </div>
      <footer className="status-bar"><span role="status">{status || (folder === 'inbox' ? `${MESSAGES.length} message(s), ${unread} unread` : '0 message(s)')}</span><span><Icon name="computer" size={14} />Working Online</span></footer>
    </div>
  );
}
