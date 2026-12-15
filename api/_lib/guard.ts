import { createHash } from 'node:crypto';
import { isIP } from 'node:net';

/**
 * Request guards shared by the serverless functions: header access, the origin
 * allowlist, client addressing and rate limiting (in-process, or atomic in
 * Upstash Redis when it is configured). Files under api/_lib are not routes.
 */

/** The parts of a Vercel request the handlers read. */
export interface GuardedRequest {
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
}

export type Environment = Record<string, string | undefined>;
export type Fetcher = typeof fetch;
export type Counter = { count: number; expires: number };
export type Limit = { key: string; maximum: number; seconds: number };


// One atomic operation increments all counters and gives each a fixed expiry.
// Return 0 when allowed, or the longest retry delay when a limit was exceeded.
const LIMIT_SCRIPT = `
local wait = 0
for i, key in ipairs(KEYS) do
  local count = redis.call('INCR', key)
  local window = tonumber(ARGV[(i - 1) * 2 + 2])
  if count == 1 then redis.call('EXPIRE', key, window) end
  if count > tonumber(ARGV[(i - 1) * 2 + 1]) then
    wait = math.max(wait, redis.call('TTL', key))
  end
end
return wait
`;

export function header(request: GuardedRequest, name: string): string {
  const value = request.headers[name];
  return typeof value === 'string' ? value : '';
}

export function allowedOrigin(origin: string, env: Environment): boolean {
  const origins = new Set(['https://atlascosan.com', 'https://www.atlascosan.com']);
  for (const deployment of [env.VERCEL_URL, env.VERCEL_PROJECT_PRODUCTION_URL]) {
    if (deployment) origins.add(`https://${deployment}`);
  }
  for (const configured of (env.CONTACT_ALLOWED_ORIGINS ?? '').split(',')) {
    const candidate = configured.trim();
    if (!candidate) continue;
    try {
      const url = new URL(candidate);
      if (url.origin === candidate && url.protocol === 'https:') origins.add(candidate);
    } catch {
      // Ignore invalid configuration instead of broadening the allowlist.
    }
  }
  if (!env.VERCEL_ENV || env.VERCEL_ENV === 'development') {
    origins.add('http://localhost:5173');
    origins.add('http://127.0.0.1:5173');
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }
  return origins.has(origin);
}

export function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function clientAddress(request: GuardedRequest, env: Environment): string {
  // Trust forwarding headers only on Vercel, where its proxy overwrites them.
  const forwarded = env.VERCEL === '1'
    ? header(request, 'x-vercel-forwarded-for') || header(request, 'x-forwarded-for')
    : '';
  const address = forwarded.split(',')[0]?.trim() || request.socket?.remoteAddress || '';
  return isIP(address) ? address : 'unknown';
}

export function localLimit(counters: Map<string, Counter>, rules: Limit[], now: number): number {
  for (const [key, counter] of counters) {
    if (counter.expires <= now) counters.delete(key);
  }
  // Bound memory even when someone rotates addresses or emails.
  if (counters.size > 5_000) return 3_600;
  let retry = 0;
  for (const rule of rules) {
    const counter = counters.get(rule.key) ?? { count: 0, expires: now + rule.seconds * 1_000 };
    counter.count += 1;
    counters.set(rule.key, counter);
    if (counter.count > rule.maximum) retry = Math.max(retry, Math.ceil((counter.expires - now) / 1_000));
  }
  return retry;
}

export async function timedJson(fetcher: Fetcher, url: string, init: RequestInit, timeout: number): Promise<{ ok: boolean; status: number; payload: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetcher(url, { ...init, redirect: 'error', signal: controller.signal });
    if (!response.ok) return { ok: false, status: response.status, payload: null };
    return { ok: true, status: response.status, payload: await response.json() as unknown };
  } finally {
    clearTimeout(timer);
  }
}

export async function persistentLimit(fetcher: Fetcher, env: Environment, rules: Limit[]): Promise<number> {
  const url = new URL(env.UPSTASH_REDIS_REST_URL!);
  if (url.protocol !== 'https:' || !url.hostname.endsWith('.upstash.io')) throw new Error('Invalid rate limit endpoint');
  const command = ['EVAL', LIMIT_SCRIPT, String(rules.length), ...rules.map((rule) => rule.key),
    ...rules.flatMap((rule) => [String(rule.maximum), String(rule.seconds)])];
  const response = await timedJson(fetcher, url.origin, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.UPSTASH_REDIS_REST_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  }, 3_000);
  if (!response.ok) throw new Error('Rate limit service unavailable');
  const payload = response.payload;
  if (!payload || typeof payload !== 'object' || !('result' in payload)
    || typeof payload.result !== 'number' || !Number.isFinite(payload.result) || payload.result < 0) {
    throw new Error('Invalid rate limit result');
  }
  return Math.ceil(payload.result);
}
