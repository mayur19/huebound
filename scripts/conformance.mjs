#!/usr/bin/env node
/**
 * Runs every compiled conformance file in its own `node --test` process and
 * prints passed/total per area plus an overall score.
 *
 *   npm run conformance            # human-readable table
 *   npm run conformance -- --json  # machine-readable summary on stdout
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = join(root, 'dist', 'tests', 'conformance');
const asJson = process.argv.includes('--json');
const PER_FILE_TIMEOUT_MS = 10 * 60 * 1000;

function countFromTap(tap, key) {
  const m = tap.match(new RegExp(`^# ${key} (\\d+)$`, 'm'));
  return m ? Number(m[1]) : 0;
}

function runFile(file) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', '--test-timeout=120000', join(dir, file)], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: PER_FILE_TIMEOUT_MS,
  });
  if (r.error) return { file, total: 0, passed: 0, error: r.error.message };
  const tap = r.stdout ?? '';
  const total = countFromTap(tap, 'tests');
  const passed = countFromTap(tap, 'pass');
  return { file, total, passed, error: total === 0 ? (r.stderr || 'no tests reported').split('\n')[0] : null };
}

function main() {
  if (!existsSync(dir)) {
    console.error('dist/tests/conformance not found - run `npm run build` first');
    process.exitCode = 2;
    return;
  }
  const files = readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort();
  const results = files.map(runFile);
  const total = results.reduce((s, r) => s + r.total, 0);
  const passed = results.reduce((s, r) => s + r.passed, 0);
  const pct = total === 0 ? 0 : (100 * passed) / total;
  if (asJson) {
    console.log(JSON.stringify({ passed, total, percent: Number(pct.toFixed(2)), areas: results }, null, 2));
    return;
  }
  const width = Math.max(...results.map((r) => r.file.length));
  console.log(`${'area'.padEnd(width)}  passed / total`);
  for (const r of results) {
    const name = r.file.replace(/\.test\.js$/, '');
    console.log(`${name.padEnd(width)}  ${String(r.passed).padStart(6)} / ${String(r.total).padEnd(5)}${r.error ? `  ! ${r.error}` : ''}`);
  }
  console.log('-'.repeat(width + 18));
  console.log(`Conformance: ${passed}/${total} passed (${pct.toFixed(1)}%)`);
}

main();
