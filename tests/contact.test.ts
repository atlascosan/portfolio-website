import { describe, expect, it, vi } from 'vitest';
import { createContactHandler, type ContactRequest, type ContactResponse } from '../api/contact';

const NOW = Date.UTC(2026, 9, 3, 12);
const REQUEST_ID = '795cf2fa-505d-4ffb-bcf5-e11689c3ce6f';
const ENV = { RESEND_API_KEY: 'test-private-key', CONTACT_FROM: 'Atlas Portfolio <portfolio@atlascosan.com>' };

function payload(overrides: Record<string, unknown> = {}) {
  return {
    name: 'Recruiter',
    email: 'recruiter@example.com',
    message: 'I would like to discuss a backend engineering role.',
    website: '',
    startedAt: NOW - 10_000,
    requestId: REQUEST_ID,
    ...overrides,
  };
}

function request(body: unknown = payload(), overrides: Partial<ContactRequest> = {}): ContactRequest {
  return {
    method: 'POST',
    headers: { origin: 'https://atlascosan.com', 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' },
    body,
    socket: { remoteAddress: '127.0.0.1' },
    ...overrides,
  };
}

function response() {
  const capture: { code: number; body: unknown; headers: Record<string, string> } = { code: 200, body: undefined, headers: {} };
  const res: ContactResponse = {
    setHeader(name, value) { capture.headers[name] = value; },
    status(code) { capture.code = code; return res; },
    json(body) { capture.body = body; },
  };
  return { res, capture };
}

function transport() {
  return vi.fn<typeof fetch>(async () => Response.json({ id: 'accepted-email-receipt' }));
}

async function send(handler: ReturnType<typeof createContactHandler>, req = request()) {
  const { res, capture } = response();
  await handler(req, res);
  return capture;
}

describe('MSN contact endpoint', () => {
  it('forwards a validated message only to Atlas with a visitor reply address and idempotency key', async () => {
    const fetcher = transport();
    const handler = createContactHandler({ env: ENV, now: () => NOW, fetch: fetcher });
    const result = await send(handler, request(payload({ name: '  Recruiter  ', email: 'Recruiter@Example.com', message: 'Line one of message\r\nLine two <b>raw text</b>' })));
    expect(result.code).toBe(200);
    expect(result.body).toEqual({ ok: true, message: 'Your message was accepted for email delivery. Atlas will reply by email.' });
    expect(result.headers['Cache-Control']).toBe('no-store');
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer test-private-key', 'Idempotency-Key': `portfolio-contact/${REQUEST_ID}` });
    const email = JSON.parse(String(init?.body));
    expect(email.to).toEqual(['cosanatlas@gmail.com']);
    expect(email.reply_to).toBe('recruiter@example.com');
    expect(email.subject).toBe('Portfolio message from Recruiter');
    expect(email.text).toContain('Line one of message\nLine two <b>raw text</b>');
    expect(email).not.toHaveProperty('html');
    expect(JSON.stringify(result.body)).not.toContain('test-private-key');
  });

  it.each([
    ['name controls', { name: 'Someone\r\nInjected' }],
    ['email controls', { email: 'name@example.com\r\nBcc: other@example.com' }],
    ['invalid email', { email: '.invalid@example.com' }],
    ['email local length', { email: `${'a'.repeat(65)}@example.com` }],
    ['short message', { message: 'hi' }],
    ['long message', { message: 'x'.repeat(4_001) }],
    ['message control', { message: 'This is invalid\u0000 text' }],
    ['honeypot', { website: 'https://spam.example.com' }],
    ['missing honeypot', { website: undefined }],
    ['completion too fast', { startedAt: NOW - 100 }],
    ['future completion', { startedAt: NOW + 10_000 }],
    ['expired form', { startedAt: NOW - 86_400_001 }],
    ['invalid request ID', { requestId: 'not-a-uuid' }],
    ['non-string data', { name: ['name'] }],
    ['unknown fields', { to: 'someone-else@example.com' }],
  ])('rejects %s before contacting the email provider', async (_label, override) => {
    const fetcher = transport();
    const handler = createContactHandler({ env: ENV, now: () => NOW, fetch: fetcher });
    const result = await send(handler, request(payload(override)));
    expect(result.code).toBe(400);
    expect(result.body).toMatchObject({ ok: false });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([undefined, null, [], 'invalid json', 'x'.repeat(17_000)])('rejects invalid request bodies', async (body) => {
    const fetcher = transport();
    const result = await send(createContactHandler({ env: ENV, now: () => NOW, fetch: fetcher }), request(payload(), { body }));
    expect(result.code).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('accepts the raw JSON body used by HTTP handlers', async () => {
    const result = await send(createContactHandler({ env: ENV, now: () => NOW, fetch: transport() }), request(JSON.stringify(payload())));
    expect(result.code).toBe(200);
  });

  it('rejects content length before parsing', async () => {
    const fetcher = transport();
    const req = request();
    req.headers['content-length'] = '17000';
    const result = await send(createContactHandler({ env: ENV, now: () => NOW, fetch: fetcher }), req);
    expect(result.code).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('allows only POST JSON', async () => {
    const handler = createContactHandler({ env: ENV, now: () => NOW, fetch: transport() });
    const get = await send(handler, request(payload(), { method: 'GET' }));
    expect(get.code).toBe(405);
    expect(get.headers.Allow).toBe('POST');
    const wrongType = request();
    wrongType.headers['content-type'] = 'text/plain';
    expect((await send(handler, wrongType)).code).toBe(415);
  });

  it.each(['https://attacker.example', 'null', '', 'https://atlascosan.com.attacker.example'])('rejects a foreign/missing origin: %s', async (origin) => {
    const fetcher = transport();
    const req = request();
    req.headers.origin = origin;
    expect((await send(createContactHandler({ env: ENV, now: () => NOW, fetch: fetcher }), req)).code).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('permits declared preview origins and blocks localhost in production', async () => {
    const env = { ...ENV, VERCEL_ENV: 'production', VERCEL_URL: 'atlas-deployment.vercel.app', CONTACT_ALLOWED_ORIGINS: 'https://atlas-preview.example.com' };
    const handler = createContactHandler({ env, now: () => NOW, fetch: transport() });
    for (const origin of ['https://atlas-deployment.vercel.app', 'https://atlas-preview.example.com']) {
      const req = request();
      req.headers.origin = origin;
      expect((await send(handler, req)).code).toBe(200);
    }
    const local = request();
    local.headers.origin = 'http://localhost:5173';
    expect((await send(handler, local)).code).toBe(403);
  });

  it('returns an honest unavailable state when credentials are absent', async () => {
    const fetcher = transport();
    const result = await send(createContactHandler({ env: {}, now: () => NOW, fetch: fetcher }));
    expect(result.code).toBe(503);
    expect(result.body).toMatchObject({ ok: false, error: expect.stringContaining('not configured') });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it.each([400, 401, 403, 409, 429, 500])('never reports success after provider HTTP %s', async (status) => {
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ message: 'Provider details must stay private' }, { status }));
    const result = await send(createContactHandler({ env: ENV, now: () => NOW, fetch: fetcher }));
    expect(result.code).toBe(502);
    expect(result.body).toMatchObject({ ok: false });
    expect(JSON.stringify(result.body)).not.toContain('Provider details');
  });

  it('never reports success after a network timeout or absent receipt', async () => {
    const rejected = vi.fn<typeof fetch>(async () => { throw new DOMException('timeout', 'AbortError'); });
    expect((await send(createContactHandler({ env: ENV, now: () => NOW, fetch: rejected }))).code).toBe(502);
    const noReceipt = vi.fn<typeof fetch>(async () => Response.json({}));
    expect((await send(createContactHandler({ env: ENV, now: () => NOW, fetch: noReceipt }))).code).toBe(502);
  });

  it('actually aborts slow transport rather than waiting indefinitely', async () => {
    vi.useFakeTimers();
    try {
      const slow = vi.fn<typeof fetch>(async (_url, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(new DOMException('timeout', 'AbortError')));
      }));
      const pending = send(createContactHandler({ env: ENV, now: () => NOW, fetch: slow }));
      await vi.advanceTimersByTimeAsync(10_001);
      expect((await pending).code).toBe(502);
      expect(slow.mock.calls[0][1]?.signal?.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('limits repeated submissions by email and returns retry guidance', async () => {
    let now = NOW;
    const fetcher = transport();
    const handler = createContactHandler({ env: ENV, now: () => now, fetch: fetcher });
    for (let count = 0; count < 3; count += 1) expect((await send(handler)).code).toBe(200);
    const limited = await send(handler);
    expect(limited.code).toBe(429);
    expect(Number(limited.headers['Retry-After'])).toBeGreaterThan(0);
    expect(fetcher).toHaveBeenCalledTimes(3);
    now += 3_600_001;
    expect((await send(handler, request(payload({ startedAt: now - 5_000 })))).code).toBe(200);
  });

  it('does not trust spoofable forwarded IP headers in local development', async () => {
    const fetcher = transport();
    const handler = createContactHandler({ env: ENV, now: () => NOW, fetch: fetcher });
    for (let count = 0; count < 5; count += 1) {
      const req = request(payload({ email: `visitor-${count}@example.com` }));
      req.headers['x-forwarded-for'] = `192.0.2.${count + 1}`;
      expect((await send(handler, req)).code).toBe(200);
    }
    const next = request(payload({ email: 'visitor-six@example.com' }));
    next.headers['x-forwarded-for'] = '192.0.2.99';
    expect((await send(handler, next)).code).toBe(429);
  });

  it('uses an atomic persistent limiter and keeps raw addresses out of counter keys', async () => {
    const env = { ...ENV, VERCEL: '1', UPSTASH_REDIS_REST_URL: 'https://portfolio.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'private-redis-token' };
    const fetcher = vi.fn<typeof fetch>(async (url) => Response.json(String(url).includes('upstash') ? { result: 0 } : { id: 'email-id' }));
    const req = request();
    req.headers['x-vercel-forwarded-for'] = '203.0.113.10';
    expect((await send(createContactHandler({ env, now: () => NOW, fetch: fetcher }), req)).code).toBe(200);
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://portfolio.upstash.io');
    expect(init?.headers).toMatchObject({ Authorization: 'Bearer private-redis-token' });
    const command = JSON.parse(String(init?.body));
    expect(command[0]).toBe('EVAL');
    expect(command[2]).toBe('3');
    expect(command.slice(3, 6).join(' ')).not.toContain('203.0.113.10');
    expect(command.slice(3, 6).join(' ')).not.toContain('recruiter@example.com');
  });

  it('honors a persistent limiter rejection before attempting email', async () => {
    const env = { ...ENV, UPSTASH_REDIS_REST_URL: 'https://portfolio.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'token' };
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ result: 120 }));
    const result = await send(createContactHandler({ env, now: () => NOW, fetch: fetcher }));
    expect(result.code).toBe(429);
    expect(result.headers['Retry-After']).toBe('120');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it.each([
    { UPSTASH_REDIS_REST_URL: 'https://portfolio.upstash.io' },
    { CONTACT_REQUIRE_PERSISTENT_LIMIT: 'true' },
    { UPSTASH_REDIS_REST_URL: 'http://portfolio.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'token' },
    { UPSTASH_REDIS_REST_URL: 'https://attacker.example', UPSTASH_REDIS_REST_TOKEN: 'token' },
  ])('fails closed for unsafe/incomplete persistent limiter settings', async (settings) => {
    const fetcher = transport();
    const result = await send(createContactHandler({ env: { ...ENV, ...settings }, now: () => NOW, fetch: fetcher }));
    expect(result.code).toBe(503);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('fails closed when the configured limiter is unavailable', async () => {
    const env = { ...ENV, UPSTASH_REDIS_REST_URL: 'https://portfolio.upstash.io', UPSTASH_REDIS_REST_TOKEN: 'token' };
    const fetcher = vi.fn<typeof fetch>(async () => Response.json({ error: 'Quota exceeded' }, { status: 429 }));
    const result = await send(createContactHandler({ env, now: () => NOW, fetch: fetcher }));
    expect(result.code).toBe(503);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});
