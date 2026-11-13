export type AppId =
  | 'projects' | 'experience' | 'education' | 'skills' | 'cv'
  | 'msn' | 'mail' | 'terminal' | 'minesweeper' | 'settings'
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

/** Start → All Programs. */
export const programs: AppId[] = ['terminal', 'cv', 'settings', 'minesweeper', 'msn', 'mail', 'skills'];
