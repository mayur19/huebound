import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import { createHttpServer } from './http.js';

const DEFAULT_PORT = 8080;
const DEFAULT_HOST = '127.0.0.1';

function parsePort(raw: string | undefined): number {
  if (raw === undefined || raw === '') return DEFAULT_PORT;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 65535) {
    throw new RangeError(`PORT must be an integer in [0, 65535], got "${raw}"`);
  }
  return n;
}

function log(line: string): void {
  process.stdout.write(`[huebound] ${line}\n`);
}

function main(): void {
  const root = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
  const port = parsePort(process.env['PORT']);
  const host = process.env['HOST'] ?? DEFAULT_HOST;
  const server = createHttpServer({
    mounts: [
      { prefix: '/dist/src/', dir: join(root, 'dist', 'src') },
      { prefix: '/', dir: join(root, 'public') },
    ],
    log,
  });
  server.on('error', (e) => {
    log(`server error: ${e.message}`);
    process.exitCode = 1;
  });
  server.listen(port, host, () => log(`serving http://${host}:${port}/`));
  const stop = (): void => {
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

try {
  main();
} catch (e) {
  process.stderr.write(`[huebound] failed to start: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
}
