/**
 * Conformance: join codes, lobby registry, matchmaking, streamer queue (SPEC LOBBY-001..LOBBY-015, STREAM-001..STREAM-005).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatJoinCode, generateJoinCode, JOIN_CODE_ALPHABET, normalizeJoinCode } from '../../src/lobby/join-code.js';
import type { LobbyRegistry } from '../../src/lobby/registry.js';
import { createLobby, createRegistry, expireIdle, IDLE_EXPIRY_MS, joinLobby, leaveLobby, listPublicLobbies, quickMatch } from '../../src/lobby/registry.js';
import { admitForMatch, createViewerQueue, enqueueViewer, queuePosition, redactJoinCode, removeViewer } from '../../src/lobby/viewer-queue.js';
import { createRng } from '../../src/util/rng.js';
import type { Result } from '../../src/util/errors.js';

function must<T>(r: Result<T, unknown>): T {
  if (!r.ok) throw new Error(`unexpected error ${String(r.error)}`);
  return r.value;
}
const req = (hostId: string, visibility: 'public' | 'private' = 'public', maxPlayers = 8, nowMs = 0) => ({ hostId, visibility, roomId: 'kitchen', maxPlayers, nowMs });

describe('LOBBY join codes', () => {
  it('LOBBY-001a codes are 6 symbols from the 31-symbol alphabet', () => {
    const rng = createRng(1);
    for (let i = 0; i < 200; i++) assert.match(generateJoinCode(rng), /^[ABCDEFGHJKMNPQRSTUVWXYZ2-9]{6}$/);
    assert.equal(JOIN_CODE_ALPHABET.length, 31);
  });
  it('LOBBY-001b generation follows the rng exactly (alphabet[nextInt(31)] six times)', () => {
    const r1 = createRng(42), r2 = createRng(42);
    const expected = Array.from({ length: 6 }, () => JOIN_CODE_ALPHABET[r2.nextInt(31)]).join('');
    assert.equal(generateJoinCode(r1), expected);
  });
  it('LOBBY-002a normalisation uppercases and strips spaces and dashes', () => {
    assert.equal(normalizeJoinCode(' abc-def '), 'ABCDEF');
    assert.equal(normalizeJoinCode('ab cd ef'), 'ABCDEF');
  });
  it('LOBBY-002b ambiguous or wrong-length codes are rejected', () => {
    for (const bad of ['ABCDE', 'ABCDEFG', 'ABCDE0', 'ABCDEI', 'ABCDEL', 'ABCDEO', 'ABC_DE', '']) assert.equal(normalizeJoinCode(bad), null, bad);
  });
  it('LOBBY-003 display format inserts a dash', () => assert.equal(formatJoinCode('ABCDEF'), 'ABC-DEF'));
});

describe('LOBBY registry', () => {
  const rng = () => createRng(7);
  it('LOBBY-010a creating a lobby registers host membership', () => {
    const { registry, lobby } = must(createLobby(createRegistry(), req('h'), rng()));
    assert.equal(lobby.hostId, 'h');
    assert.deepEqual(lobby.playerIds, ['h']);
    assert.equal(registry.membership.get('h'), lobby.code);
  });
  it('LOBBY-010b codes are unique among active lobbies', () => {
    let reg: LobbyRegistry = createRegistry();
    const r = createRng(3);
    const codes = new Set<string>();
    for (let i = 0; i < 300; i++) {
      const out = must(createLobby(reg, req(`h${i}`), r));
      reg = out.registry;
      codes.add(out.lobby.code);
    }
    assert.equal(codes.size, 300);
  });
  it('LOBBY-010c a player cannot host two lobbies', () => {
    const { registry } = must(createLobby(createRegistry(), req('h'), rng()));
    const again = createLobby(registry, req('h'), rng());
    assert.ok(!again.ok && again.error === 'already_in_lobby');
  });
  it('LOBBY-011a joining by a lower-case dashed code works', () => {
    const { registry, lobby } = must(createLobby(createRegistry(), req('h'), rng()));
    const reg = must(joinLobby(registry, formatJoinCode(lobby.code).toLowerCase(), 'p', 1));
    assert.deepEqual(reg.lobbies.get(lobby.code)!.playerIds, ['h', 'p']);
  });
  it('LOBBY-011b full lobbies and unknown codes are rejected', () => {
    const { registry, lobby } = must(createLobby(createRegistry(), req('h', 'private', 2), rng()));
    const reg = must(joinLobby(registry, lobby.code, 'p1', 1));
    const full = joinLobby(reg, lobby.code, 'p2', 2);
    assert.ok(!full.ok && full.error === 'full');
    const none = joinLobby(reg, 'ZZZZZZ', 'p2', 2);
    assert.ok(!none.ok && none.error === 'not_found');
    const bad = joinLobby(reg, 'O0O0O0', 'p2', 2);
    assert.ok(!bad.ok && bad.error === 'invalid_code');
  });
  it('LOBBY-012a the host leaving passes host to the earliest remaining joiner', () => {
    const { registry, lobby } = must(createLobby(createRegistry(), req('h'), rng()));
    let reg = must(joinLobby(registry, lobby.code, 'a', 1));
    reg = must(joinLobby(reg, lobby.code, 'b', 2));
    reg = must(leaveLobby(reg, 'h', 3));
    assert.equal(reg.lobbies.get(lobby.code)!.hostId, 'a');
    assert.equal(reg.membership.has('h'), false);
  });
  it('LOBBY-012b the last player leaving deletes the lobby', () => {
    const { registry, lobby } = must(createLobby(createRegistry(), req('h'), rng()));
    assert.equal(must(leaveLobby(registry, 'h', 1)).lobbies.has(lobby.code), false);
  });
  it('LOBBY-013 public listing hides private and full lobbies and sorts by size', () => {
    const r = createRng(11);
    let reg: LobbyRegistry = createRegistry();
    const a = must(createLobby(reg, req('a', 'public', 8, 0), r)); reg = a.registry;
    const b = must(createLobby(reg, req('b', 'public', 8, 1), r)); reg = b.registry;
    const c = must(createLobby(reg, req('c', 'private', 8, 2), r)); reg = c.registry;
    const d = must(createLobby(reg, req('d', 'public', 2, 3), r)); reg = d.registry;
    reg = must(joinLobby(reg, b.lobby.code, 'x', 4));
    reg = must(joinLobby(reg, d.lobby.code, 'y', 5));
    assert.deepEqual(listPublicLobbies(reg).map((l) => l.hostId), ['b', 'a']);
  });
  it('LOBBY-014a quick match joins the fullest open public lobby', () => {
    const r = createRng(5);
    let reg: LobbyRegistry = createRegistry();
    const a = must(createLobby(reg, req('a'), r)); reg = a.registry;
    const b = must(createLobby(reg, req('b'), r)); reg = b.registry;
    reg = must(joinLobby(reg, b.lobby.code, 'x', 1));
    const q = must(quickMatch(reg, 'me', 2, r));
    assert.equal(q.code, b.lobby.code);
  });
  it('LOBBY-014b quick match creates a public kitchen lobby when none is open', () => {
    const q = must(quickMatch(createRegistry(), 'me', 0, createRng(1)));
    const l = q.registry.lobbies.get(q.code)!;
    assert.equal(l.visibility, 'public');
    assert.equal(l.roomId, 'kitchen');
    assert.equal(l.maxPlayers, 8);
  });
  it('LOBBY-015 idle lobbies expire after 10 minutes', () => {
    const { registry, lobby } = must(createLobby(createRegistry(), req('h'), rng()));
    assert.equal(expireIdle(registry, IDLE_EXPIRY_MS - 1).lobbies.has(lobby.code), true);
    const after = expireIdle(registry, IDLE_EXPIRY_MS + 1);
    assert.equal(after.lobbies.has(lobby.code), false);
    assert.equal(after.membership.has('h'), false);
  });
});

describe('STREAM viewer queue', () => {
  const q0 = () => createViewerQueue({ cooldownMatches: 1 });
  it('STREAM-001a viewers queue in FIFO order with 1-based positions', () => {
    let q = must(enqueueViewer(q0(), 'ann', 0));
    q = must(enqueueViewer(q, 'bob', 1));
    assert.equal(queuePosition(q, 'bob'), 2);
    assert.equal(queuePosition(q, 'nobody'), null);
  });
  it('STREAM-001b duplicates are detected case-insensitively after trimming', () => {
    const q = must(enqueueViewer(q0(), 'Ann', 0));
    const r = enqueueViewer(q, '  aNN ', 1);
    assert.ok(!r.ok && r.error === 'duplicate');
  });
  it('STREAM-001c invalid names and a full queue are rejected', () => {
    assert.ok(!enqueueViewer(q0(), '', 0).ok);
    assert.ok(!enqueueViewer(q0(), '<b>', 0).ok);
    let q = q0();
    for (let i = 0; i < 200; i++) q = must(enqueueViewer(q, `v${i}`, i));
    const r = enqueueViewer(q, 'late', 999);
    assert.ok(!r.ok && r.error === 'queue_full');
  });
  it('STREAM-002 admission takes the first N viewers and removes them from the queue', () => {
    let q = q0();
    for (const n of ['a', 'b', 'c']) q = must(enqueueViewer(q, n, 0));
    const r = admitForMatch(q, 2);
    assert.deepEqual(r.admitted, ['a', 'b']);
    assert.equal(queuePosition(r.queue, 'c'), 1);
  });
  it('STREAM-003 a viewer who just played is skipped for cooldownMatches but keeps their place', () => {
    let q = q0();
    q = must(enqueueViewer(q, 'a', 0));
    q = admitForMatch(q, 1).queue;
    q = must(enqueueViewer(q, 'a', 1));
    q = must(enqueueViewer(q, 'b', 2));
    const r = admitForMatch(q, 1);
    assert.deepEqual(r.admitted, ['b']);
    assert.equal(queuePosition(r.queue, 'a'), 1);
    assert.deepEqual(admitForMatch(r.queue, 1).admitted, ['a']);
  });
  it('STREAM-004 removing a viewer that is not queued is an error', () => {
    const r = removeViewer(q0(), 'ghost');
    assert.ok(!r.ok && r.error === 'not_queued');
  });
  it('STREAM-005 streamer mode redacts join codes', () => {
    assert.equal(redactJoinCode('ABC-DEF'), '***-***');
  });
});
