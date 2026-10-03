import { useState } from 'react';
import type { AppId } from '../data/apps';
import { profile } from '../data/portfolio';
import Icon from '../components/Icon';

export default function Mailbox({open, close}: {open: (id: AppId) => void; close: () => void}) {
  const [inbox, setInbox] = useState(true);
  const [folders, setFolders] = useState(true);
  return <div className="mail-app">
    <nav className="menu-row" aria-label="Mail menu"><button onClick={close}>File · Close</button><button onClick={() => setFolders(!folders)}>View · Folders</button></nav>
    <div className="mail-toolbar"><button onClick={() => open('msn')}><Icon name="msn" size={25}/>Reply</button><span className="toolbar-divider"/><button onClick={() => setInbox(true)}><Icon name="mail" size={26}/>Inbox</button><span className="mail-toolbar-brand">Outlook Express</span></div>
    <div className={`mail-layout ${folders ? '' : 'hide-mail-folders'}`}>
      {folders && <aside className="mail-folders"><h3>Folders</h3><span className="local-folders"><Icon name="computer" size={16}/>Local Folders</span><button className={inbox ? 'selected-mail-folder' : ''} onClick={() => setInbox(true)}><Icon name="mail" size={16}/>Inbox <b>(1)</b></button><button className={!inbox ? 'selected-mail-folder' : ''} onClick={() => setInbox(false)}><Icon name="folder" size={16}/>Sent Items</button><div className="mail-side-note">A little introduction,<br/>from me to you.</div></aside>}
      <div className="mail-reading-pane">{inbox ? <>
        <div className="mail-list-heading"><span>From</span><span>Subject</span></div><button className="welcome-mail-row" onClick={() => setInbox(true)}><Icon name="mail" size={16}/><span>Atlas Coşan</span><strong>Welcome to my desktop!</strong></button>
        <div className="mail-envelope"><div><span>From:</span><strong>{profile.name}</strong></div><div><span>To:</span><span>You, my visitor</span></div><div><span>Subject:</span><strong>Welcome to my desktop!</strong></div></div>
        <article className="welcome-letter"><h1>Hello there. Welcome in!</h1><p>I’m Atlas, a Computer Science & Engineering student at Sabancı University in Istanbul. I build backend systems and practical AI tools.</p><p><strong>{profile.availability}</strong></p><p>Open <strong>My Projects</strong> to explore my work. The other desktop folders hold my experience, education, skills, and CV. Say hello through <strong>MSN Messenger</strong>.</p><p className="mail-signature">Thanks for stopping by,<br/><strong>Atlas</strong></p></article>
      </> : <div className="empty-mail"><Icon name="mail" size={42}/><strong>No sent messages here.</strong><p>Use MSN Messenger to leave me a message.</p></div>}</div>
    </div><footer className="status-bar"><span>{inbox ? '1 message' : '0 messages'}</span><span>Welcome to my desktop</span></footer>
  </div>;
}
