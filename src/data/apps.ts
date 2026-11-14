export type AppId =
  | 'projects' | 'experience' | 'education' | 'skills' | 'cv'
  | 'msn' | 'chat' | 'mail' | 'terminal' | 'minesweeper' | 'solitaire' | 'chess' | 'doom' | 'settings'
  | `project:${string}`;

export type AppDefinition = { title: string; icon: string; width: number; height: number };

/** Window title, icon and opening size for every application. */
export const apps: Record<string, AppDefinition> = {
  projects: { title: 'My Projects', icon: 'folder', width: 780, height: 560 },
  experience: { title: 'Experience', icon: 'folder', width: 780, height: 590 },
  education: { title: 'Education & Training', icon: 'folder', width: 780, height: 590 },
  skills: { title: 'System Properties', icon: 'computer', width: 470, height: 540 },
  cv: { title: 'Curriculum Vitae', icon: 'document', width: 740, height: 620 },
  msn: { title: 'MSN Messenger', icon: 'msn', width: 440, height: 590 },
  mail: { title: 'Inbox — Outlook Express', icon: 'mail', width: 640, height: 500 },
  terminal: { title: 'Command Prompt', icon: 'terminal', width: 660, height: 420 },
  minesweeper: { title: 'Minesweeper', icon: 'minesweeper', width: 348, height: 560 },
  solitaire: { title: 'Solitaire', icon: 'solitaire.svg', width: 640, height: 520 },
  chess: { title: 'Chess', icon: 'chess.svg', width: 700, height: 600 },
  doom: { title: 'Freedoom', icon: 'doom.svg', width: 680, height: 580 },
  chat: { title: 'atlascosan26 — Conversation', icon: 'msn', width: 470, height: 520 },
  settings: { title: 'Display Properties', icon: 'computer', width: 440, height: 560 },
};

/** Shortcuts on the desktop, in column order. */
export const desktopApps: { id: AppId; label: string; icon: string }[] = [
  { id: 'projects', label: 'My Projects', icon: 'folder' },
  { id: 'experience', label: 'Experience', icon: 'folder' },
  { id: 'education', label: 'Education & Training', icon: 'folder' },
  { id: 'skills', label: 'My Skills', icon: 'computer' },
  { id: 'cv', label: 'My CV', icon: 'document' },
  { id: 'msn', label: 'MSN Messenger', icon: 'msn' },
  { id: 'mail', label: 'Outlook Express', icon: 'mail' },
  { id: 'terminal', label: 'Command Prompt', icon: 'terminal' },
];

/** Games, shown in their own column at the top right of the desktop. */
export const desktopGames: { id: AppId; label: string; icon: string }[] = [
  { id: 'solitaire', label: 'Solitaire', icon: 'solitaire.svg' },
  { id: 'chess', label: 'Chess', icon: 'chess.svg' },
  { id: 'doom', label: 'Freedoom', icon: 'doom.svg' },
  { id: 'minesweeper', label: 'Minesweeper', icon: 'minesweeper' },
];

/** Every desktop shortcut, in keyboard order: the left column, then the games. */
export const allShortcuts = [...desktopApps, ...desktopGames];

/** Start → All Programs. */
export const programs: AppId[] = ['chess', 'terminal', 'cv', 'settings', 'doom', 'minesweeper', 'msn', 'mail', 'solitaire', 'skills'];
