import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseClientMessage, validateClientMessage } from '../../src/protocol/validate.js';

describe('protocol validation', () => {
  it('accepts a well-formed hello', () => {
    const r = parseClientMessage(JSON.stringify({ type: 'hello', protocol: 1, name: 'Mint Fox' }));
    assert.equal(r.ok, true);
  });
  it('rejects bad JSON, unknown types and oversized frames', () => {
    assert.deepEqual(parseClientMessage('{nope').ok, false);
    const unknown = validateClientMessage({ type: 'teleport' });
    assert.ok(!unknown.ok && unknown.error.code === 'unknown_type');
    const big = parseClientMessage(JSON.stringify({ type: 'chat', text: 'x'.repeat(20_000) }));
    assert.ok(!big.ok && big.error.code === 'too_large');
  });
  it('rejects unknown fields and missing fields', () => {
    const extra = validateClientMessage({ type: 'set_ready', ready: true, admin: true });
    assert.ok(!extra.ok && extra.error.code === 'unknown_field');
    const missing = validateClientMessage({ type: 'set_ready' });
    assert.ok(!missing.ok && missing.error.code === 'missing_field');
  });
  it('enforces numeric ranges on input', () => {
    const base = { type: 'input', seq: 1, dtMs: 16, move: [0, 0, 1], yaw: 0, pitch: 0, jump: false };
    assert.equal(validateClientMessage(base).ok, true);
    assert.equal(validateClientMessage({ ...base, dtMs: 500 }).ok, false);
    assert.equal(validateClientMessage({ ...base, move: [0, 0, 2] }).ok, false);
    assert.equal(validateClientMessage({ ...base, seq: 1.5 }).ok, false);
    assert.equal(validateClientMessage({ ...base, yaw: Number.NaN }).ok, false);
  });
  it('rejects prototype-pollution style type names', () => {
    assert.equal(validateClientMessage({ type: '__proto__' }).ok, false);
    assert.equal(validateClientMessage({ type: 'toString' }).ok, false);
  });
  it('validates names', () => {
    assert.equal(validateClientMessage({ type: 'hello', protocol: 1, name: '<script>' }).ok, false);
    assert.equal(validateClientMessage({ type: 'hello', protocol: 1, name: '' }).ok, false);
  });
});
