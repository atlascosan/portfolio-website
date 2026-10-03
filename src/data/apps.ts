export type AppId = 'projects' | 'experience' | 'education' | 'skills' | 'cv' | 'msn' | 'mail' | 'terminal' | 'minesweeper' | 'settings' | `project:${string}`;
export const apps: Record<string, { title: string; icon: string; width: number; height: number }> = {
  projects: { title: 'My Projects', icon: 'folder', width: 760, height: 530 },
  experience: { title: 'Experience', icon: 'folder', width: 760, height: 570 },
  education: { title: 'Education & Training', icon: 'folder', width: 760, height: 570 },
  skills: { title: 'Skills', icon: 'computer', width: 660, height: 480 },
  cv: { title: 'Curriculum Vitae', icon: 'document', width: 740, height: 620 },
  msn: { title: 'MSN Messenger', icon: 'msn', width: 440, height: 570 },
  mail: { title: 'Inbox — Outlook Express', icon: 'mail', width: 610, height: 470 },
  terminal: { title: 'Command Prompt', icon: 'terminal', width: 640, height: 400 },
  minesweeper: { title: 'Minesweeper', icon: 'minesweeper', width: 348, height: 560 },
  settings: { title: 'Control Panel', icon: 'computer', width: 480, height: 400 },
};
export const desktopApps: {id: AppId; label: string; icon: string}[] = [
  {id: 'projects', label: 'My Projects', icon: 'folder'},
  {id: 'experience', label: 'Experience', icon: 'folder'},
  {id: 'education', label: 'Education & Training', icon: 'folder'},
  {id: 'skills', label: 'My Skills', icon: 'computer'},
  {id: 'cv', label: 'My CV', icon: 'document'},
  {id: 'msn', label: 'MSN Messenger', icon: 'msn'},
  {id: 'mail', label: 'Outlook Express', icon: 'mail'},
  {id: 'terminal', label: 'Command Prompt', icon: 'terminal'},
];
