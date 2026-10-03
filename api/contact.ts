import { createHash } from 'node:crypto';
import { isIP } from 'node:net';

/** Structural types keep this Vercel Node function independent of an SDK. */
export interface ContactRequest {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

export interface ContactResponse {
  setHeader(name: string, value: string): unknown;
  status(code: number): ContactResponse;
  json(body: unknown): unknown;
}

type Environment = Record<string, string | undefined>;
type Fetcher = typeof fetch;
type Counter = { count: number; expires: number };
type Limit = { key: string; maximum: number; seconds: number };

interface HandlerOptions {
  env?: Environment;
  fetch?: Fetcher;
  now?: () => number;
}

interface ContactData {
  name: string;
  email: string;
  message: string;
  requestId: string;
}

const MAX_BODY_BYTES = 16_384;
const RECIPIENT = 'cosanatlas@gmail.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
const SINGLE_LINE_CONTROL = /[\u0000-\u001f\u007f]/;
const MESSAGE_CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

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

function header(request: ContactRequest, name: string): string {
  const value = request.headers[name];
  return typeof value === 'string' ? value : '';
}

function allowedOrigin(origin: string, env: Environment): boolean {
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

function parseBody(request: ContactRequest): Record<string, unknown> | null {
  const length = header(request, 'content-length');
  if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BODY_BYTES)) return null;
  try {
    const raw = typeof request.body === 'string'
      ? request.body
      : Buffer.isBuffer(request.body)
        ? request.body.toString('utf8')
        : JSON.stringify(request.body);
    if (!raw || Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

function validate(body: Record<string, unknown>, now: number): ContactData | string {
  const keys = ['name', 'email', 'message', 'website', 'startedAt', 'requestId'];
  if (Object.keys(body).some((key) => !keys.includes(key))) return 'Please send only the contact form fields.';
  if (typeof body.website !== 'string' || body.website !== '') return 'This submission could not be accepted.';
  if (typeof body.startedAt !== 'number' || !Number.isSafeInteger(body.startedAt)) {
    return 'Please reopen MSN Messenger before sending your message.';
  }
  const elapsed = now - body.startedAt;
  if (elapsed < 1_500) return 'Please take a moment to write your message, then try again.';
  if (elapsed > 86_400_000) return 'Please reopen MSN Messenger before sending your message.';
  if (typeof body.requestId !== 'string' || !UUID.test(body.requestId)) return 'Please retry your message from MSN Messenger.';
  if (typeof body.name !== 'string' || typeof body.email !== 'string' || typeof body.message !== 'string') {
    return 'Please enter your name, email address, and message.';
  }
  const name = body.name.trim();
  const email = body.email.trim().toLowerCase();
  const message = body.message.replace(/\r\n?/g, '\n').trim();
  if (name.length < 1 || name.length > 80 || SINGLE_LINE_CONTROL.test(name)) {
    return 'Please enter a name between 1 and 80 characters.';
  }
  const [local, domain] = email.split('@');
  if (email.length > 254 || SINGLE_LINE_CONTROL.test(email) || !EMAIL.test(email)
    || !local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')
    || !domain || domain.split('.').some((label) => label.length > 63)) {
    return 'Please enter a valid email address.';
  }
  if (message.length < 10 || message.length > 4_000 || MESSAGE_CONTROL.test(message)) {
    return 'Please write a message between 10 and 4,000 characters.';
  }
  return { name, email, message, requestId: body.requestId.toLowerCase() };
}

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function clientAddress(request: ContactRequest, env: Environment): string {
  // Trust forwarding headers only on Vercel, where its proxy overwrites them.
  const forwarded = env.VERCEL === '1'
    ? header(request, 'x-vercel-forwarded-for') || header(request, 'x-forwarded-for')
    : '';
  const address = forwarded.split(',')[0]?.trim() || request.socket?.remoteAddress || '';
  return isIP(address) ? address : 'unknown';
}

function limits(address: string, email: string, now: number): Limit[] {
  const hour = Math.floor(now / 3_600_000);
  const day = Math.floor(now / 86_400_000);
  return [
    { key: `portfolio:contact:ip:${hash(address)}:${hour}`, maximum: 5, seconds: 3_600 },
    { key: `portfolio:contact:email:${hash(email)}:${hour}`, maximum: 3, seconds: 3_600 },
    { key: `portfolio:contact:daily:${day}`, maximum: 80, seconds: 86_400 },
  ];
}

function localLimit(counters: Map<string, Counter>, rules: Limit[], now: number): number {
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

async function timedJson(fetcher: Fetcher, url: string, init: RequestInit, timeout: number): Promise<{ ok: boolean; payload: unknown }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetcher(url, { ...init, signal: controller.signal });
    if (!response.ok) return { ok: false, payload: null };
    return { ok: true, payload: await response.json() as unknown };
  } finally {
    clearTimeout(timer);
  }
}

async function persistentLimit(fetcher: Fetcher, env: Environment, rules: Limit[]): Promise<number> {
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

export function createContactHandler(options: HandlerOptions = {}) {
  // This map is deliberately process-local; use Upstash for cross-instance limits.
  const counters = new Map<string, Counter>();
  return async (request: ContactRequest, response: ContactResponse): Promise<void> => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const fail = (status: number, error: string) => { response.status(status).json({ ok: false, error }); };
    if (request.method !== 'POST') {
      response.setHeader('Allow', 'POST');
      fail(405, 'Use the MSN Messenger form to send a message.');
      return;
    }
    const env = options.env ?? process.env;
    const fetcher = options.fetch ?? fetch;
    const now = (options.now ?? Date.now)();
    if (!allowedOrigin(header(request, 'origin'), env) || header(request, 'sec-fetch-site') === 'cross-site') {
      fail(403, 'Please send your message from this portfolio.');
      return;
    }
    if (!/^application\/json(?:\s*;.*)?$/i.test(header(request, 'content-type'))) {
      fail(415, 'The contact form requires a JSON request.');
      return;
    }
    const body = parseBody(request);
    if (!body) {
      fail(400, 'The message is invalid or too large.');
      return;
    }
    const data = validate(body, now);
    if (typeof data === 'string') {
      fail(400, data);
      return;
    }
    if (!env.RESEND_API_KEY || !env.CONTACT_FROM || SINGLE_LINE_CONTROL.test(env.CONTACT_FROM)) {
      fail(503, 'Email delivery is not configured yet. Please email cosanatlas@gmail.com directly.');
      return;
    }
    const rules = limits(clientAddress(request, env), data.email, now);
    let retry: number;
    try {
      const anyUpstashSetting = Boolean(env.UPSTASH_REDIS_REST_URL || env.UPSTASH_REDIS_REST_TOKEN);
      if (anyUpstashSetting && (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN)) {
        throw new Error('Incomplete rate limit configuration');
      }
      if (env.CONTACT_REQUIRE_PERSISTENT_LIMIT === 'true' && !anyUpstashSetting) {
        throw new Error('Persistent rate limiting is required');
      }
      retry = anyUpstashSetting ? await persistentLimit(fetcher, env, rules) : localLimit(counters, rules, now);
    } catch {
      // Fail closed if a configured limiter cannot enforce its rules.
      fail(503, 'Messaging is temporarily unavailable. Please keep your message and try again later.');
      return;
    }
    if (retry > 0) {
      response.setHeader('Retry-After', String(retry));
      fail(429, 'Too many messages have been submitted. Please try again later or email Atlas directly.');
      return;
    }
    try {
      const sent = await timedJson(fetcher, 'https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `portfolio-contact/${data.requestId}`,
        },
        body: JSON.stringify({
          from: env.CONTACT_FROM,
          to: [RECIPIENT],
          reply_to: data.email,
          subject: `Portfolio message from ${data.name}`,
          text: `Name: ${data.name}\nReply email: ${data.email}\n\n${data.message}\n\nSent through atlascosan.com MSN Messenger.`,
        }),
      }, 10_000);
      if (!sent.ok) {
        fail(502, 'Email delivery was not confirmed. Your message is still here; please retry or email Atlas directly.');
        return;
      }
      const receipt = sent.payload;
      if (!receipt || typeof receipt !== 'object' || !('id' in receipt)
        || typeof receipt.id !== 'string' || !receipt.id.trim()) {
        throw new Error('No email receipt');
      }
      response.status(200).json({
        ok: true,
        message: 'Your message was accepted for email delivery. Atlas will reply by email.',
      });
    } catch {
      fail(502, 'Email delivery was not confirmed. Please retry with the same message or email Atlas directly.');
    }
  };
}

export default createContactHandler();
