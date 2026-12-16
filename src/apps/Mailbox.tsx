import { useLocale } from '../lib/i18n';
import { useState, type ReactNode } from 'react';
import { usePortfolio } from '../data/localizedPortfolio';
import { sound } from '../lib/sound';
import { useDesktop } from '../shell/context';
import Icon from '../components/Icon';

type Message = { id: string; subject: string; received: string; body: ReactNode };

function messages(t: ReturnType<typeof useLocale>['t'], availability: string): Message[] {
  return [
  {
    id: 'welcome',
    subject: t('Welcome to my desktop!'),
    received: t('Today'),
    body: <>
      <h1>{t('Hello there. Welcome in!')}</h1>
      <p>{t('I’m Atlas, a Computer Science & Engineering student at Sabancı University in Istanbul. I build backend systems and practical AI tools.')}</p>
      <p><strong>{availability}</strong></p>
      <p>{t('Open My Projects to explore my work. The other desktop folders hold my experience, education, skills, and CV. Say hello through MSN Messenger.')}</p>
      <p className="mail-signature">{t('Thanks for stopping by,')}<br /><strong>Atlas</strong></p>
    </>,
  },
  {
    id: 'shortcuts',
    subject: t('A few things this desktop can do'),
    received: t('Today'),
    body: <>
      <h1>{t('This desktop actually works.')}</h1>
      <p>{t('It is not a screenshot with links on it: there is a window manager underneath, the sounds are synthesised, and the hill outside is drawn live. A few things worth trying:')}</p>
      <ul>
        <li><strong>{t('The hill keeps your time.')}</strong>{' '}{t('The wallpaper is drawn live and follows your clock, from sunrise to a starry night. Right-click the desktop to change it.')}</li>
        <li>{t('Command Prompt understands help, projects, open orbeatz, wallpaper night and more.')}</li>
        <li>{t('Alt + F4 closes the active window, and windows can be dragged, resized, minimised and maximised.')}</li>
        <li>{t('Start → Turn Off Computer really does shut it down. You can turn it back on.')}</li>
        <li>{t('The speaker in the corner switches on sound, all of it synthesised in your browser.')}</li>
      </ul>
      <p className="mail-signature">{t('Have a look around,')}<br /><strong>Atlas</strong></p>
    </>,
  },
];
}

/** Outlook Express, holding the letters that introduce the portfolio. */
export default function Mailbox() {
  const { t } = useLocale();
  const { open, close } = useDesktop();
  const { profile } = usePortfolio();
  const letters = messages(t, profile.availability);
  const [folder, setFolder] = useState<'inbox' | 'sent'>('inbox');
  const [folders, setFolders] = useState(true);
  const [selected, setSelected] = useState(letters[0].id);
  const [read, setRead] = useState<string[]>([letters[0].id]);
  const [status, setStatus] = useState('');
  const message = letters.find(entry => entry.id === selected) ?? letters[0];
  const unread = letters.length - read.length;

  function select(id: string) {
    setSelected(id);
    setRead(current => (current.includes(id) ? current : [...current, id]));
  }

  function sendReceive() {
    sound.play('balloon');
    setStatus(t('No new messages — you are up to date.'));
    window.setTimeout(() => setStatus(''), 4000);
  }

  return (
    <div className="mail">
      <nav className="menu-bar" aria-label={t("Mail menu")}>
        <div className="menu-bar-item"><button onClick={() => close('mail')}>{t("File")}</button></div>
        <div className="menu-bar-item"><button aria-pressed={folders} onClick={() => setFolders(current => !current)}>{t("View")}</button></div>
        <div className="menu-bar-item"><button onClick={() => open('msn')}>{t("Message")}</button></div>
        <span className="menu-bar-flag" aria-hidden="true"><Icon name="windows" size={20} /></span>
      </nav>
      <div className="tool-bar">
        <button onClick={() => open('msn')}><Icon name="document" size={22} />{t("Create Mail")}</button>
        <button onClick={() => open('msn')}><Icon name="msn" size={22} />{t("Reply")}</button>
        <span className="tool-divider" aria-hidden="true" />
        <button onClick={sendReceive}><Icon name="mail" size={22} />{t("Send/Recv")}</button>
        <span className="tool-brand" aria-hidden="true">Outlook<b>Express</b></span>
      </div>
      <div className={`mail-layout ${folders ? '' : 'is-wide'}`}>
        {folders && (
          <aside className="mail-folders" aria-label={t("Folders")}>
            <h3>{t("Folders")}</h3>
            <span className="mail-root"><Icon name="computer" size={16} />{t("Local Folders")}</span>
            <button className={folder === 'inbox' ? 'is-selected' : ''} onClick={() => setFolder('inbox')}><Icon name="mail" size={16} />{t("Inbox")}{unread > 0 && <b> ({unread})</b>}</button>
            <button className={folder === 'sent' ? 'is-selected' : ''} onClick={() => setFolder('sent')}><Icon name="folder" size={16} />{t("Sent Items")}</button>
          </aside>
        )}
        <div className="mail-pane">
          {folder === 'inbox' ? <>
            <div className="mail-list" role="listbox" aria-label={t("Messages")}>
              <div className="mail-list-head" aria-hidden="true"><span>{t("From")}</span><span>{t("Subject")}</span><span>{t("Received")}</span></div>
              {letters.map(entry => (
                <button key={entry.id} role="option" aria-selected={entry.id === selected} className={read.includes(entry.id) ? '' : 'is-unread'} onClick={() => select(entry.id)}>
                  <span><Icon name="mail" size={16} />Atlas Coşan</span><span>{entry.subject}</span><span>{entry.received}</span>
                </button>
              ))}
            </div>
            <div className="mail-envelope">
              <div><span>{t("From:")}</span><strong>{profile.name}</strong></div>
              <div><span>{t("To:")}</span><span>{t("You, my visitor")}</span></div>
              <div><span>{t("Subject:")}</span><strong>{message.subject}</strong></div>
            </div>
            <article className="letter" key={message.id}>{message.body}</article>
          </> : (
            <div className="mail-empty">
              <Icon name="mail" size={42} />
              <strong>{t("There are no items in this view.")}</strong>
              <p>{t("Use MSN Messenger to send me a message — it arrives in my real inbox.")}</p>
              <button className="xp-button" onClick={() => open('msn')}>{t("Open MSN Messenger")}</button>
            </div>
          )}
        </div>
      </div>
      <footer className="status-bar"><span role="status">{status || (folder === 'inbox' ? t('{count} message(s), {unread} unread', { count: letters.length, unread }) : t('0 message(s)'))}</span><span><Icon name="computer" size={14} />{t("Working Online")}</span></footer>
    </div>
  );
}
