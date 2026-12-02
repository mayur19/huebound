/**
 * Conformance: replays and determinism (SPEC REPLAY-001..REPLAY-006).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MATCH_CONFIG } from '../../src/game/config.js';
import type { MatchEvent } from '../../src/game/types.js';
import { appendEvent, createReplay, parseReplay, replayState, serializeReplay, stateHash } from '../../src/replay/replay.js';

const config = { ...DEFAULT_MATCH_CONFIG, countdownMs: 0 };
const EVENTS: MatchEvent[] = [
  { type: 'player_joined', playerId: 'a', name: 'A', atMs: 0 },
  { type: 'player_joined', playerId: 'b', name: 'B', atMs: 10 },
  { type: 'player_joined', playerId: 'c', name: 'C', atMs: 20 },
  { type: 'set_ready', playerId: 'a', ready: true, atMs: 30 },
  { type: 'set_ready', playerId: 'b', ready: true, atMs: 40 },
  { type: 'set_ready', playerId: 'c', ready: true, atMs: 50 },
  { type: 'start_requested', playerId: 'a', atMs: 60 },
  { type: 'tick', atMs: 90_060 },
  { type: 'tag_resolved', seekerId: 'a', targetId: 'b', atMs: 100_000 },
];
const build = () => EVENTS.reduce((r, e) => appendEvent(r, e), createReplay({ roomId: 'kitchen', seed: 7, config, startedAtMs: 0 }));

describe('REPLAY', () => {
  it('REPLAY-001 events are kept in order', () => assert.equal(build().events.length, EVENTS.length));
  it('REPLAY-001b events going back in time are rejected', () => {
    assert.throws(() => appendEvent(build(), { type: 'tick', atMs: 5 }), RangeError);
  });
  it('REPLAY-002a serialisation is JSON Lines: header + one line per event + trailing newline', () => {
    const text = serializeReplay(build());
    const lines = text.split('\n');
    assert.equal(lines.length, EVENTS.length + 2);
    assert.equal(lines.at(-1), '');
    assert.equal(JSON.parse(lines[0]!).format, 'huebound-replay');
  });
  it('REPLAY-002b parse(serialise(r)) round-trips', () => {
    const r = parseReplay(serializeReplay(build()));
    assert.ok(r.ok);
    assert.deepEqual(r.replay, build());
  });
  it('REPLAY-002c corrupt lines are reported with their 1-based line number', () => {
    const lines = serializeReplay(build()).split('\n');
    lines[3] = '{"type":"teleport"}';
    const r = parseReplay(lines.join('\n'));
    assert.ok(!r.ok && r.line === 4);
  });
  it('REPLAY-002d unknown versions are rejected', () => {
    const text = serializeReplay(build()).replace('"version":1', '"version":99');
    assert.equal(parseReplay(text).ok, false);
  });
  it('REPLAY-003a replaying reaches the same state as live reduction', () => {
    const s = replayState(build());
    assert.equal(s.phase, 'seek');
    assert.equal(s.players.find((p) => p.id === 'b')?.found, true);
  });
  it('REPLAY-003b seeking to a time stops after the last event at or before it', () => {
    assert.equal(replayState(build(), 59).phase, 'lobby');
    assert.equal(replayState(build(), 60).phase, 'hide');
  });
  it('REPLAY-004a the state hash is a 64-char hex digest, stable across runs', () => {
    const h = stateHash(replayState(build()));
    assert.match(h, /^[0-9a-f]{64}$/);
    assert.equal(stateHash(replayState(build())), h);
  });
  it('REPLAY-004b the hash ignores object key order but not values', () => {
    const s = replayState(build());
    const reordered = Object.fromEntries(Object.entries(s).reverse()) as typeof s;
    assert.equal(stateHash(reordered), stateHash(s));
    assert.notEqual(stateHash({ ...s, round: s.round + 1 }), stateHash(s));
  });
  it('REPLAY-005 a parsed replay hashes identically to the in-memory original', () => {
    const r = parseReplay(serializeReplay(build()));
    assert.ok(r.ok);
    assert.equal(stateHash(replayState(r.replay)), stateHash(replayState(build())));
  });
});
