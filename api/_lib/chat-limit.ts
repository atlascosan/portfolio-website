import { SocketAddress, isIP } from 'node:net';
import { hash, header, type Environment, type GuardedRequest } from './guard.js';

type Rule = { key: string; maximum: number; seconds: number };

const VISITOR_HOURLY_LIMIT = 100;
export const CHAT_LIMITS = {
  sitePerFourMinutes: 50,
  sitePerDay: VISITOR_HOURLY_LIMIT * 2,
  visitorPerHour: VISITOR_HOURLY_LIMIT,
} as const;

function visitorNetwork(request: GuardedRequest, env: Environment): string {
  // Vercel supplies this header. For local testing use the actual socket.
  const address = (env.VERCEL === '1' ? header(request, 'x-vercel-forwarded-for') : request.socket?.remoteAddress)?.trim() ?? '';
  const version = isIP(address);
  if (version === 4) return address;
  if (version !== 6 || address.includes('%')) return 'unknown';

  const normalized = new SocketAddress({ address, family: 'ipv6' }).address;
  if (normalized.startsWith('::ffff:') && isIP(normalized.slice(7)) === 4) return normalized.slice(7);
  const [head, tail] = normalized.split('::');
  const groups = head ? head.split(':') : [];
  if (tail !== undefined) {
    const rest = tail ? tail.split(':') : [];
    groups.push(...Array<string>(8 - groups.length - rest.length).fill('0'), ...rest);
  }
  // IPv6 privacy addresses within one /64 share the visitor allowance.
  return groups.slice(0, 4).join(':');
}

function budget(value: string | undefined, ceiling: number): number {
  if (value === undefined || value === '') return ceiling;
  if (!/^\d+$/.test(value) || Number(value) < 1 || Number(value) > ceiling) throw new Error('Invalid chat quota');
  return Number(value);
}

export function createChatLimiter() {
  const local = new Map<string, number[]>();
  // One synchronous check and reservation per process. Only admitted calls
  // allocate entries, so the 24-hour budget also bounds memory per instance.
  return (request: GuardedRequest, env: Environment, now: number): number => {
    const ip = hash(visitorNetwork(request, env));
    const rules: Rule[] = [
      { key: 'site:day', maximum: budget(env.CHAT_SITE_DAILY_LIMIT, CHAT_LIMITS.sitePerDay), seconds: 86_400 },
      { key: 'site:four-minutes', maximum: budget(env.CHAT_SITE_FOUR_MINUTE_LIMIT, CHAT_LIMITS.sitePerFourMinutes), seconds: 240 },
      { key: `visitor:hour:${ip}`, maximum: CHAT_LIMITS.visitorPerHour, seconds: 3_600 },
    ];
    for (const [key, times] of local) {
      if (now - times[times.length - 1] >= 86_400_000) local.delete(key);
    }
    const active = rules.map(({ key, seconds }) => (local.get(key) ?? []).filter(time => now - time < seconds * 1_000));
    let retry = 0;
    for (const [index, rule] of rules.entries()) {
      const times = active[index];
      if (times.length >= rule.maximum) {
        const expires = times[times.length - rule.maximum] + rule.seconds * 1_000;
        retry = Math.max(retry, Math.ceil((expires - now) / 1_000));
      }
    }
    if (retry) return retry;
    rules.forEach(({ key }, index) => local.set(key, [...active[index], now]));
    return 0;
  };
}
