/**
 * Conformance: chat filtering and rate limiting (SPEC CHAT-001..CHAT-005, SEC-001..SEC-003).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterChat, foldForMatching } from '../../src/chat/filter.js';
import { createBucket, LIMITS, tryTake } from '../../src/server/rate-limit.js';

const LIST = ['meanie', 'grump'];

describe('CHAT filter', () => {
  it('CHAT-001a clean text passes through unchanged', () => {
    assert.deepEqual(filterChat('nice hiding spot!', LIST), { text: 'nice hiding spot!', flagged: false, dropped: false });
  });
  it('CHAT-001b control characters are removed and whitespace collapsed', () => {
    assert.equal(filterChat('  hi\u0007\tthere \n\n friend  ', LIST).text, 'hi there friend');
  });
  it('CHAT-001c messages are truncated to 200 characters', () => {
    assert.equal(filterChat('a'.repeat(250), LIST).text.length, 200);
  });
  it('CHAT-002 folding handles case, leetspeak and stretched letters', () => {
    assert.equal(foldForMatching('M3@N1E'), 'meanie');
    assert.equal(foldForMatching('Grrrummmp'), 'grump');
    assert.equal(foldForMatching('$7op'), 'stop');
  });
  it('CHAT-003 blocked words are masked with asterisks of the same length', () => {
    assert.deepEqual(filterChat('you MEANIE', LIST), { text: 'you ******', flagged: true, dropped: false });
    assert.equal(filterChat('gr00mp? no: grump!', LIST).text, 'gr00mp? no: *****!');
  });
  it('CHAT-004 matching is whole-word only', () => {
    assert.equal(filterChat('grumpy is fine', LIST).text, 'grumpy is fine');
  });
  it('CHAT-005 empty or whitespace-only messages are dropped', () => {
    assert.equal(filterChat(' \u0000 \t', LIST).dropped, true);
  });
  it('CHAT-005b input strings are not mutated and HTML is not interpreted', () => {
    assert.equal(filterChat('<b>hi</b>', LIST).text, '<b>hi</b>');
  });
});

describe('SEC token buckets', () => {
  it('SEC-001a a fresh bucket is full', () => {
    let b = createBucket(5, 0.5, 0);
    for (let i = 0; i < 5; i++) {
      const r = tryTake(b, 0);
      assert.equal(r.allowed, true);
      b = r.bucket;
    }
    assert.equal(tryTake(b, 0).allowed, false);
  });
  it('SEC-001b refill is continuous and capped', () => {
    let b = createBucket(5, 0.5, 0);
    for (let i = 0; i < 5; i++) b = tryTake(b, 0).bucket;
    assert.equal(tryTake(b, 1_999).allowed, false);
    assert.equal(tryTake(b, 2_000).allowed, true);
    assert.equal(tryTake(b, 1_000_000).bucket.tokens, 4);
  });
  it('SEC-001c a denied take does not consume tokens', () => {
    const b = createBucket(1, 1, 0);
    const empty = tryTake(b, 0).bucket;
    const denied = tryTake(empty, 500);
    assert.equal(denied.allowed, false);
    assert.ok(Math.abs(denied.bucket.tokens - 0.5) < 1e-9);
  });
  it('SEC-002 configured limits', () => {
    assert.deepEqual(LIMITS.chat, { capacity: 5, refillPerSec: 0.5 });
    assert.deepEqual(LIMITS.tag, { capacity: 2, refillPerSec: 2 });
  });
  it('SEC-003 buckets are immutable values', () => {
    const b = createBucket(2, 1, 0);
    tryTake(b, 0);
    assert.equal(b.tokens, 2);
  });
});
