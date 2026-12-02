import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import type { StaticMount } from './static.js';
import { contentTypeFor, resolveStaticPath } from './static.js';

export interface HttpServerOptions {
  readonly mounts: readonly StaticMount[];
  readonly log?: (line: string) => void;
}

const SECURITY_HEADERS: Readonly<Record<string, string>> = {
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; connect-src 'self' ws: wss:",
};

function send(res: ServerResponse, status: number, body: string | Uint8Array, type: string): void {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...SECURITY_HEADERS });
  res.end(body);
}

async function handle(req: IncomingMessage, res: ServerResponse, opts: HttpServerOptions): Promise<void> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    send(res, 405, 'method not allowed', 'text/plain; charset=utf-8');
    return;
  }
  const url = req.url ?? '/';
  if (url === '/healthz') {
    send(res, 200, JSON.stringify({ ok: true }), 'application/json; charset=utf-8');
    return;
  }
  const file = resolveStaticPath(url, opts.mounts);
  if (file === null) {
    send(res, 404, 'not found', 'text/plain; charset=utf-8');
    return;
  }
  try {
    const st = await stat(file);
    if (!st.isFile()) throw new Error('not a file');
    send(res, 200, req.method === 'HEAD' ? '' : await readFile(file), contentTypeFor(file) ?? 'application/octet-stream');
  } catch {
    send(res, 404, 'not found', 'text/plain; charset=utf-8');
  }
}

/** Creates the static HTTP server. WebSocket upgrade handling arrives with HB-040. */
export function createHttpServer(opts: HttpServerOptions): Server {
  return createServer((req, res) => {
    handle(req, res, opts).catch((e: unknown) => {
      opts.log?.(`request failed: ${e instanceof Error ? e.message : String(e)}`);
      send(res, 500, 'internal error', 'text/plain; charset=utf-8');
    });
  });
}
