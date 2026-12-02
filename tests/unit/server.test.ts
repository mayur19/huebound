import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { resolveStaticPath } from '../../src/server/static.js';
import { createRng } from '../../src/util/rng.js';

const ROOT = join('/', 'srv', 'huebound');
const MOUNTS = [
  { prefix: '/dist/src/', dir: join(ROOT, 'dist', 'src') },
  { prefix: '/', dir: join(ROOT, 'public') },
];

describe('static path resolution', () => {
  it('maps / to index.html', () => assert.equal(resolveStaticPath('/', MOUNTS), join(ROOT, 'public', 'index.html')));
  it('maps compiled client modules', () => {
    assert.equal(resolveStaticPath('/dist/src/client/main.js', MOUNTS), join(ROOT, 'dist', 'src', 'client', 'main.js'));
  });
  it('never resolves outside a mount (dot segments, encoded traversal)', () => {
    for (const u of ['/../package.json', '/%2e%2e/package.json', '/dist/src/../../package.json', '/dist/src/..%2f..%2fpackage.json', '/..%5c..%5cpackage.json']) {
      const r = resolveStaticPath(u, MOUNTS);
      assert.ok(r === null || r.startsWith(join(ROOT, 'public')) || r.startsWith(join(ROOT, 'dist', 'src')), `${u} -> ${r}`);
      assert.ok(r === null || !r.endsWith(join(ROOT, 'package.json')), u);
    }
  });
  it('rejects NUL bytes and malformed escapes', () => {
    for (const u of ['/a%00.html', '/%E0%A4%A']) assert.equal(resolveStaticPath(u, MOUNTS), null, u);
  });
  it('refuses unknown extensions', () => assert.equal(resolveStaticPath('/secret.env', MOUNTS), null));
});

describe('rng', () => {
  it('is deterministic per seed', () => {
    const a = createRng(42), b = createRng(42);
    for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
  });
  it('stays in range', () => {
    const r = createRng(7);
    for (let i = 0; i < 1000; i++) {
      const v = r.nextInt(31);
      assert.ok(Number.isInteger(v) && v >= 0 && v < 31);
    }
  });
  it('validates arguments', () => {
    assert.throws(() => createRng(Number.NaN), RangeError);
    assert.throws(() => createRng(1).nextInt(0), RangeError);
  });
});
