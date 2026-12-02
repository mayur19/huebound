import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validateMatchConfig, DEFAULT_MATCH_CONFIG } from '../../src/game/config.js';
import { createMatch, reduce, timeRemaining } from '../../src/game/machine.js';
import { assignRoles, autoRoundCount, seekerCount } from '../../src/game/roles.js';
import { idsWithRole, lobbyWith, startedMatch, tick } from '../helpers/match.js';

describe('roles', () => {
  it('seeker count is max(1, floor(n/4))', () => {
    assert.deepEqual([2, 3, 4, 7, 8, 10].map(seekerCount), [1, 1, 1, 1, 2, 2]);
  });
  it('auto round count lets everyone seek once', () => {
    assert.deepEqual([2, 5, 8, 10].map(autoRoundCount), [2, 5, 4, 5]);
  });
  it('rotation is deterministic and covers every player', () => {
    const ids = ['a', 'b', 'c', 'd', 'e'];
    const seekers = [1, 2, 3, 4, 5].map((r) => [...assignRoles(ids, r)].find(([, role]) => role === 'seeker')![0]);
    assert.deepEqual(seekers, ids);
  });
});

describe('config', () => {
  it('accepts defaults and rejects out-of-range values', () => {
    assert.equal(validateMatchConfig(DEFAULT_MATCH_CONFIG), DEFAULT_MATCH_CONFIG);
    assert.throws(() => createMatch({ hideMs: 5 }), RangeError);
    assert.throws(() => createMatch({ maxPlayers: 11 }), RangeError);
  });
});

describe('lobby', () => {
  it('rejects the 11th player', () => {
    const s = lobbyWith(10);
    const t = reduce(s, { type: 'player_joined', playerId: 'x', name: 'X', atMs: 0 });
    assert.deepEqual(t.effects, [{ type: 'rejected', reason: 'lobby_full', event: 'player_joined' }]);
  });
  it('rejects duplicate ids', () => {
    const t = reduce(lobbyWith(2), { type: 'player_joined', playerId: 'p1', name: 'again', atMs: 0 });
    assert.equal(t.effects[0]?.type, 'rejected');
  });
  it('only the host may start, with enough ready players', () => {
    assert.equal(reduce(lobbyWith(3), { type: 'start_requested', playerId: 'p1', atMs: 0 }).state.phase, 'lobby');
    assert.equal(reduce(lobbyWith(1), { type: 'start_requested', playerId: 'p0', atMs: 0 }).state.phase, 'lobby');
    const notReady = reduce(lobbyWith(3), { type: 'set_ready', playerId: 'p2', ready: false, atMs: 0 }).state;
    assert.deepEqual(reduce(notReady, { type: 'start_requested', playerId: 'p0', atMs: 0 }).effects[0], { type: 'rejected', reason: 'not_all_ready', event: 'start_requested' });
  });
});

describe('phases', () => {
  it('start enters hide with roles assigned', () => {
    const { state, effects } = startedMatch(4);
    assert.equal(state.phase, 'hide');
    assert.equal(state.round, 1);
    assert.deepEqual(idsWithRole(state, 'seeker'), ['p0']);
    assert.deepEqual(effects, [{ type: 'phase_changed', phase: 'hide', round: 1 }]);
    assert.equal(timeRemaining(state, 30_000), 60_000);
  });
  it('hide -> seek -> results on timers', () => {
    const s0 = startedMatch(3).state;
    assert.equal(tick(s0, 89_999).state.phase, 'hide');
    const s1 = tick(s0, 90_000).state;
    assert.equal(s1.phase, 'seek');
    const t2 = tick(s1, 270_000);
    assert.equal(t2.state.phase, 'results');
    assert.equal(t2.state.lastWinner, 'hiders');
  });
  it('finding every hider ends the round for the seekers', () => {
    const seek = tick(startedMatch(3).state, 90_000).state;
    const a = reduce(seek, { type: 'tag_resolved', seekerId: 'p0', targetId: 'p1', atMs: 100_000 }).state;
    assert.equal(a.phase, 'seek');
    const b = reduce(a, { type: 'tag_resolved', seekerId: 'p0', targetId: 'p2', atMs: 110_000 });
    assert.equal(b.state.phase, 'results');
    assert.equal(b.state.lastWinner, 'seekers');
  });
  it('hiders cannot tag', () => {
    const seek = tick(startedMatch(3).state, 90_000).state;
    const t = reduce(seek, { type: 'tag_resolved', seekerId: 'p1', targetId: 'p2', atMs: 100_000 });
    assert.equal(t.effects[0]?.type, 'rejected');
  });
  it('results -> next round rotates the seeker, then the match ends', () => {
    let s = startedMatch(2).state;
    for (const at of [90_000, 270_000, 280_000]) s = tick(s, at).state;
    assert.equal(s.round, 2);
    assert.deepEqual(idsWithRole(s, 'seeker'), ['p1']);
    for (const at of [370_000, 550_000]) s = tick(s, at).state;
    const end = tick(s, 560_000);
    assert.equal(end.state.phase, 'ended');
    assert.ok(end.effects.some((e) => e.type === 'match_ended'));
  });
  it('reduce never mutates the input state', () => {
    const s = startedMatch(3).state;
    const snapshot = JSON.stringify(s);
    tick(s, 90_000);
    reduce(s, { type: 'player_left', playerId: 'p1', atMs: 1 });
    assert.equal(JSON.stringify(s), snapshot);
  });
});
