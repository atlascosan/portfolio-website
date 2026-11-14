import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin } from 'vite';
import { createContactHandler, type ContactRequest, type ContactResponse } from '../api/contact.ts';
import { createChatHandler } from '../api/chat.ts';

const MAX_BYTES = 16_384;

class BodyReadError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

/** Bounded local parsing mirrors Vercel's parsed-body interface. */
export function readContactBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let bytes = 0;
    const chunks: Buffer[] = [];
    const length = request.headers['content-length'];
    if (length && (!/^\d+$/.test(length) || Number(length) > MAX_BYTES)) {
      request.resume();
      reject(new BodyReadError(413, 'The message is too large.'));
      return;
    }
    const cleanup = () => {
      clearTimeout(timer);
      request.off('data', onData);
      request.off('end', onEnd);
      request.off('error', onError);
      request.off('aborted', onAborted);
    };
    const fail = (error: Error) => {
      cleanup();
      // IncomingMessage may emit an error after its aborted event. Keep that
      // late transport error from escaping after this promise already failed.
      request.once('error', () => undefined);
      request.resume();
      reject(error);
    };
    const onData = (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      bytes += buffer.byteLength;
      if (bytes > MAX_BYTES) {
        fail(new BodyReadError(413, 'The message is too large.'));
        return;
      }
      chunks.push(buffer);
    };
    const onEnd = () => { cleanup(); resolve(Buffer.concat(chunks).toString('utf8')); };
    const onError = () => fail(new BodyReadError(400, 'The message could not be read.'));
    const onAborted = () => fail(new BodyReadError(400, 'The message request was interrupted.'));
    const timer = setTimeout(() => fail(new BodyReadError(408, 'The message request timed out. Please retry.')), 10_000);
    request.on('data', onData);
    request.on('end', onEnd);
    request.on('error', onError);
    request.on('aborted', onAborted);
  });
}

function adaptResponse(response: ServerResponse): ContactResponse {
  const adapter: ContactResponse = {
    setHeader(name, value) { response.setHeader(name, value); },
    status(code) { response.statusCode = code; return adapter; },
    json(body) {
      response.setHeader('Content-Type', 'application/json; charset=utf-8');
      response.end(JSON.stringify(body));
    },
  };
  return adapter;
}

/** Serves the two serverless functions, /api/contact and /api/chat, during `npm run dev`. */
export default function contactPlugin(): Plugin {
  let handler = createContactHandler();
  let chat = createChatHandler();
  return {
    name: 'atlas-local-contact-api',
    configResolved(config) {
      // Loaded only into this server closure. Never assign these values to
      // config.env, define, or a VITE_ variable that enters the browser bundle.
      const env = { ...loadEnv(config.mode, config.envDir, ''), ...process.env };
      handler = createContactHandler({ env });
      chat = createChatHandler({ env });
    },
    configureServer(server) {
      server.middlewares.use(async (request, response, next) => {
        const path = (request.url ?? '').split('?')[0];
        if (path !== '/api/contact' && path !== '/api/chat') {
          next();
          return;
        }
        const adapter = adaptResponse(response);
        try {
          const body = request.method === 'POST' ? await readContactBody(request) : undefined;
          const input: ContactRequest = {
            method: request.method,
            headers: request.headers,
            socket: request.socket,
            body,
          };
          await (path === '/api/chat' ? chat : handler)(input, adapter);
        } catch (error) {
          if (response.writableEnded || response.destroyed) return;
          adapter.setHeader('Cache-Control', 'no-store');
          adapter.status(error instanceof BodyReadError ? error.status : 500).json({
            ok: false,
            error: error instanceof BodyReadError ? error.message : 'Messaging is temporarily unavailable. Please retry.',
          });
        }
      });
    },
  };
}
