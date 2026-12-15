import { SocketAddress, isIP } from 'node:net';
import { randomUUID } from 'node:crypto';
import { hash, header, timedJson, type Environment, type Fetcher, type GuardedRequest } from './guard.js';

type Rule = { key: string; maximum: number; seconds: number };

export const CHAT_LIMITS = { sitePerMinute: 4, sitePerDay: 40, visitorPerMinute: 3, visitorPerHour: 10 } as const;

// Make the check and reservation one atomic Redis operation. Use Redis's clock
// and rolling windows so concurrent Vercel instances can't double a boundary.
// Check the site budgets first and create visitor keys only for admitted calls.
const RESERVE = `
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
for i, key in ipairs(KEYS) do
  local window = tonumber(ARGV[i * 2 + 1]) * 1000
  redis.call('ZREMRANGEBYSCORE', key, '-inf', now - window)
  if redis.call('ZCARD', key) >= tonumber(ARGV[i * 2]) then
    local first = redis.call('ZRANGE', key, 0, 0, 'WITHSCORES')
    return math.max(1, math.ceil((tonumber(first[2]) + window - now) / 1000))
  end
end
for i, key in ipairs(KEYS) do
  redis.call('ZADD', key, now, ARGV[1])
  redis.call('EXPIRE', key, tonumber(ARGV[i * 2 + 1]))
end
return 0
`;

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
  return async (request: GuardedRequest, env: Environment, fetcher: Fetcher, now: number): Promise<number> => {
    const ip = hash(visitorNetwork(request, env));
    const rules: Rule[] = [
      { key: 'site:day', maximum: budget(env.CHAT_SITE_DAILY_LIMIT, CHAT_LIMITS.sitePerDay), seconds: 86_400 },
      { key: 'site:minute', maximum: budget(env.CHAT_SITE_MINUTE_LIMIT, CHAT_LIMITS.sitePerMinute), seconds: 60 },
      { key: `visitor:hour:${ip}`, maximum: CHAT_LIMITS.visitorPerHour, seconds: 3_600 },
      { key: `visitor:minute:${ip}`, maximum: CHAT_LIMITS.visitorPerMinute, seconds: 60 },
    ];
    const url = env.UPSTASH_REDIS_REST_URL;
    const token = env.UPSTASH_REDIS_REST_TOKEN;
    if (url && token) {
      const redis = new URL(url);
      if (redis.protocol !== 'https:' || !redis.hostname.endsWith('.upstash.io') || redis.username || redis.password || redis.port) {
        throw new Error('Invalid chat limiter URL');
      }
      const command = ['EVAL', RESERVE, String(rules.length), ...rules.map(rule => `portfolio:chat:v2:${rule.key}`),
        randomUUID(), ...rules.flatMap(rule => [String(rule.maximum), String(rule.seconds)])];
      const result = await timedJson(fetcher, redis.origin, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(command),
      }, 2_500);
      const seconds = (result.payload as { result?: unknown } | null)?.result;
      if (!result.ok || typeof seconds !== 'number' || !Number.isInteger(seconds) || seconds < 0 || seconds > 86_400) {
        throw new Error('Chat limiter unavailable');
      }
      return seconds;
    }

    // Preview and production need a shared budget. Partial configuration is
    // also an error during development.
    if (url || token || env.VERCEL_ENV === 'production' || env.VERCEL_ENV === 'preview'
      || env.NODE_ENV === 'production' || (env.VERCEL === '1' && env.VERCEL_ENV !== 'development')) {
      throw new Error('Shared chat limiter required');
    }
    for (const [key, times] of local) {
      if (now - times[times.length - 1] >= 86_400_000) local.delete(key);
    }
    const active = rules.map(({ key, seconds }) => (local.get(key) ?? []).filter(time => now - time < seconds * 1_000));
    for (const [index, rule] of rules.entries()) {
      if (active[index].length >= rule.maximum) return Math.max(1, Math.ceil((active[index][0] + rule.seconds * 1_000 - now) / 1_000));
    }
    rules.forEach(({ key }, index) => local.set(key, [...active[index], now]));
    return 0;
  };
}
