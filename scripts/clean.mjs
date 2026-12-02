import { rmSync } from 'node:fs';

try {
  rmSync(new URL('../dist', import.meta.url), { recursive: true, force: true });
} catch (err) {
  console.error('clean failed:', err instanceof Error ? err.message : err);
  process.exitCode = 1;
}
