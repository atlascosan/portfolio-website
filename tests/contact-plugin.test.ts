import type { IncomingMessage } from 'node:http';
import { PassThrough } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import { readContactBody } from '../dev/contact-plugin';

function stream(headers: IncomingMessage['headers'] = {}) {
  const readable = new PassThrough() as PassThrough & { headers: IncomingMessage['headers'] };
  readable.headers = headers;
  return { readable, request: readable as unknown as IncomingMessage };
}

describe('local contact body parser', () => {
  it('assembles split UTF-8 chunks without corrupting a visitors name', async () => {
    const { readable, request } = stream();
    const pending = readContactBody(request);
    const encoded = Buffer.from('{"name":"Coşan"}', 'utf8');
    readable.write(encoded.subarray(0, 12));
    readable.end(encoded.subarray(12));
    expect(await pending).toBe('{"name":"Coşan"}');
    expect(readable.listenerCount('data')).toBe(0);
  });

  it('rejects excessive declared lengths without buffering the body', async () => {
    const { readable, request } = stream({ 'content-length': '20000' });
    await expect(readContactBody(request)).rejects.toMatchObject({ status: 413 });
    readable.end();
  });

  it('rejects excessive streaming bodies even without a content length', async () => {
    const { readable, request } = stream();
    const pending = readContactBody(request);
    const rejected = expect(pending).rejects.toMatchObject({ status: 413 });
    readable.end(Buffer.alloc(16_385));
    await rejected;
    expect(readable.listenerCount('data')).toBe(0);
  });

  it('handles interrupted requests and a subsequent transport error', async () => {
    const { readable, request } = stream();
    const pending = readContactBody(request);
    const rejected = expect(pending).rejects.toMatchObject({ status: 400 });
    readable.emit('aborted');
    expect(() => readable.emit('error', new Error('socket disconnected'))).not.toThrow();
    readable.end();
    await rejected;
  });

  it('bounds the time spent reading an unfinished message', async () => {
    vi.useFakeTimers();
    try {
      const { readable, request } = stream();
      const pending = readContactBody(request);
      const rejected = expect(pending).rejects.toMatchObject({ status: 408 });
      await vi.advanceTimersByTimeAsync(10_001);
      await rejected;
      readable.end();
    } finally {
      vi.useRealTimers();
    }
  });
});
