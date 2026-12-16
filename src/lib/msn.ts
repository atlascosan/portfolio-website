import { translate } from './i18n';
import type { Locale } from './locale';

/**
 * The conversation with atlascosan26.
 *
 * It lives in a tiny store outside React, so closing the chat window and
 * opening it again keeps the conversation for the rest of the visit. The
 * scripted parts (his opening lines, nudges, signing off) never call the
 * model; only real visitor messages do.
 */

export type Speaker = 'atlas' | 'you' | 'system';
export type Line = { id: number; from: Speaker; text: string; at: number; nudge?: boolean };
export type Presence = 'online' | 'offline' | 'signed-out';

type State = { lines: Line[]; typing: boolean; presence: Presence; sent: number; opened: boolean; busy: boolean; retryAt: number };

/** Visitor messages per visit before he has to get off the phone line. */
export const MAX_MESSAGES = 30;

const OPENINGS = [
  ['heyyy :D', 'who is this? did u get my addy from my myspace lol'],
  ['omg hiii', 'sorry was playing cs xD whos this?'],
  ['hey :)', 'do i know u from school or from chess club? :P'],
  ['yooo', 'ur the one who added me right? :D'],
];

const NUDGE_REPLIES = ['omg stop nudging me xD', 'ok ok im here lol', 'NUDGE WAR :@', 'my whole screen shook lol'];
const IDLE_LINES = ['u there? :P', 'hellooo?? lol'];
const SIGN_OFF = ['gtg my mum needs the phone line :(', 'bye!! add me on myspace :D'];

const initialState: State = { lines: [], typing: false, presence: 'online', sent: 0, opened: false, busy: false, retryAt: 0 };
let state = initialState;
let nextId = 1;
let visit = 0;
const listeners = new Set<() => void>();

function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
}

export const chatStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  get: () => state,
};

const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];
const pause = (ms: number) => new Promise(resolve => window.setTimeout(resolve, ms));

function push(from: Speaker, text: string, nudge = false) {
  set({ lines: [...state.lines, { id: nextId++, from, text, at: Date.now(), nudge }] });
}

/** Time a teenager takes to type a line, roughly. */
export function typingDelay(text: string): number {
  return Math.min(3200, 450 + text.length * 38);
}

type Hooks = { onMessage: () => void; onNudge: () => void };

/** Show his lines one at a time, each after a believable typing pause. */
async function say(lines: string[], hooks: Hooks, session: number) {
  for (const text of lines) {
    if (session !== visit) return;
    set({ typing: true });
    await pause(typingDelay(text));
    if (session !== visit) return;
    set({ typing: false });
    push('atlas', text);
    hooks.onMessage();
  }
}

/** His opening lines, the first time the window opens in a visit. */
export async function greet(hooks: Hooks, locale: Locale = 'en') {
  if (state.opened) return;
  const session = visit;
  set({ opened: true });
  await pause(700);
  await say(pick(OPENINGS).map(line => translate(locale, line)), hooks, session);
}

/** A nudge back after a quiet spell, once per visit. */
export async function poke(hooks: Hooks, locale: Locale = 'en') {
  if (state.presence !== 'online' || state.busy || state.lines.some(line => line.nudge && line.from === 'atlas')) return;
  push('atlas', translate(locale, 'atlascosan26 just sent you a nudge.'), true);
  hooks.onNudge();
  await say([translate(locale, pick(IDLE_LINES))], hooks, visit);
}

export async function receiveNudge(hooks: Hooks, locale: Locale = 'en') {
  const session = visit;
  push('you', translate(locale, 'You have just sent a nudge.'), true);
  if (state.presence !== 'online' || state.busy) return;
  set({ busy: true });
  await pause(500);
  await say([translate(locale, pick(NUDGE_REPLIES))], hooks, session);
  if (session === visit) set({ busy: false });
}

/** The conversation as the chat endpoint expects it. */
export function transcript(lines: Line[]): { role: 'user' | 'assistant'; content: string }[] {
  return lines
    .filter(line => line.from !== 'system' && !line.nudge)
    .map(line => ({ role: line.from === 'you' ? 'user' as const : 'assistant' as const, content: line.text.slice(0, 400) }))
    .slice(-8);
}

export async function send(text: string, hooks: Hooks, locale: Locale = 'en') {
  const session = visit;
  const t = (line: string, values?: Record<string, string>) => translate(locale, line, values);
  const message = text.trim().slice(0, 400);
  if (!message || state.busy || state.retryAt > Date.now() || state.presence === 'signed-out') return;
  push('you', message);
  set({ sent: state.sent + 1, busy: true });

  if (state.sent > MAX_MESSAGES) {
    await say(SIGN_OFF.map(line => t(line)), hooks, session);
    if (session !== visit) return;
    set({ presence: 'signed-out', busy: false });
    push('system', t('atlascosan26 has signed out.'));
    return;
  }

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locale, messages: transcript(state.lines) }),
      signal: AbortSignal.timeout(20_000),
    });
    const data = await response.json().catch(() => null) as { ok?: boolean; replies?: unknown; signOff?: boolean } | null;
    if (session !== visit) return;
    if (response.status === 429) {
      const retrySeconds = Number(response.headers.get('Retry-After')) || 60;
      set({ sent: state.sent - 1, retryAt: Date.now() + 1_000 * Math.min(86_400, Math.max(1, retrySeconds)) });
      push('system', t('Chat has reached its message limit. Please try again later or message the real Atlas.'));
      return;
    }
    if (response.status === 503) {
      set({ presence: 'offline' });
      push('system', t('atlascosan26 appears to be offline. Your message could not be delivered.'));
      return;
    }
    if (!response.ok || !data?.ok || !Array.isArray(data.replies)) throw new Error('Undelivered');
    await pause(300 + Math.random() * 600);
    await say(data.replies.filter((reply): reply is string => typeof reply === 'string').slice(0, 3), hooks, session);
    if (session === visit && data.signOff) {
      set({ presence: 'signed-out' });
      push('system', t('atlascosan26 has signed out.'));
    }
  } catch {
    if (session === visit) push('system', t('The following message could not be delivered to all recipients:\n{message}', { message }));
  } finally {
    if (session === visit) set({ busy: false, typing: false });
  }
}

// ---- Emoticons ------------------------------------------------------------------

/** MSN turned typed emoticons into little pictures; these are their emoji equivalents. */
export const EMOTICONS: Record<string, string> = {
  ':)': '🙂', ':-)': '🙂', ':D': '😃', ':-D': '😃', '=D': '😃', ';)': '😉', ';-)': '😉',
  ':P': '😛', ':p': '😛', ':-P': '😛', ':(': '🙁', ':-(': '🙁', ':O': '😮', ':o': '😮',
  'xD': '😆', 'XD': '😆', '<3': '❤️', '8)': '😎', '(h)': '😎', ':S': '😖', ':s': '😖',
  ':@': '😠', '(y)': '👍', ":'(": '😢', ':|': '😐', '^_^': '😊', '(l)': '❤️', '(n)': '👎',
};

/** The ones offered in the picker, in MSN's order. */
export const PICKER = [':)', ':D', ';)', ':P', ':(', ':O', 'xD', '8)', ':S', ':@', '<3', '(y)'];

export type Segment = { text: string; emoticon?: string };

/** Split text into plain runs and emoticons, so the view can draw each one. */
export function segments(text: string): Segment[] {
  const out: Segment[] = [];
  for (const part of text.split(/(\s+)/)) {
    const emoji = EMOTICONS[part];
    if (emoji) out.push({ text: part, emoticon: emoji });
    else if (out.length && !out[out.length - 1].emoticon) out[out.length - 1].text += part;
    else out.push({ text: part });
  }
  return out;
}

/** For tests: start a fresh visit. */
export function resetChat() {
  visit += 1;
  state = initialState;
}
