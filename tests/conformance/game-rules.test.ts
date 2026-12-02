/**
 * Conformance: match state machine rules (SPEC GAME-001..GAME-030).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, reduce, reduceAll, timeRemaining } from '../../src/game/machine.js';
import { hostId } from '../../src/game/players.js';
import type { MatchState } from '../../src/game/types.js';
import { idsWithRole, lobbyWith, startedMatch, tick } from '../helpers/match.js';

const seekPhase = (n = 4, config = {}): MatchState => tick(startedMatch(n, config).state, 90_000).state;
const tag = (s: MatchState, seekerId: string, targetId: string | null, atMs: number) => reduce(s, { type: 'tag_resolved', seekerId, targetId, atMs });

describe('GAME lobby', () => {
  it('GAME-001 a new match starts in the lobby with no players', () => {
    const s = createMatch();
    assert.equal(s.phase, 'lobby');
    assert.equal(s.players.length, 0);
  });
  it('GAME-002 maxPlayers is enforced', () => {
    const t = reduce(lobbyWith(4, { maxPlayers: 4 }), { type: 'player_joined', playerId: 'x', name: 'X', atMs: 1 });
    assert.equal(t.effects[0]?.type, 'rejected');
  });
  it('GAME-003 the host is the earliest joiner and migrates when they leave', () => {
    const s = lobbyWith(3);
    assert.equal(hostId(s), 'p0');
    assert.equal(hostId(reduce(s, { type: 'player_left', playerId: 'p0', atMs: 1 }).state), 'p1');
  });
  it('GAME-004 host migration emits host_changed', () => {
    const t = reduce(lobbyWith(3), { type: 'player_left', playerId: 'p0', atMs: 1 });
    assert.ok(t.effects.some((e) => e.type === 'host_changed' && e.hostId === 'p1'));
  });
  it('GAME-005 start requires all players ready', () => {
    const s = reduce(lobbyWith(3), { type: 'set_ready', playerId: 'p1', ready: false, atMs: 0 }).state;
    assert.equal(reduce(s, { type: 'start_requested', playerId: 'p0', atMs: 0 }).state.phase, 'lobby');
  });
  it('GAME-006 a 5 s countdown precedes the hide phase when countdownMs > 0', () => {
    const t = startedMatch(3, { countdownMs: 5_000 });
    assert.equal(t.state.phase, 'countdown');
    assert.equal(timeRemaining(t.state, 0), 5_000);
    assert.equal(tick(t.state, 5_000).state.phase, 'hide');
  });
  it('GAME-007 a player leaving during the countdown returns the lobby to waiting', () => {
    const s = startedMatch(2, { countdownMs: 5_000 }).state;
    const t = reduce(s, { type: 'player_left', playerId: 'p1', atMs: 1_000 });
    assert.equal(t.state.phase, 'lobby');
  });
  it('GAME-008 joining mid-match makes the player a spectator until the next round', () => {
    const s = startedMatch(3).state;
    const t = reduce(s, { type: 'player_joined', playerId: 'late', name: 'Late', atMs: 1_000 });
    assert.equal(t.state.players.find((p) => p.id === 'late')?.role, 'spectator');
  });
});

describe('GAME phases and timers', () => {
  it('GAME-010 hide lasts hideMs, seek lasts seekMs, results lasts resultsMs', () => {
    let s = startedMatch(3).state;
    assert.equal(timeRemaining(s, 0), 90_000);
    s = tick(s, 90_000).state;
    assert.equal(timeRemaining(s, 90_000), 180_000);
    s = tick(s, 270_000).state;
    assert.equal(timeRemaining(s, 270_000), 10_000);
  });
  it('GAME-011 a late tick anchors the next phase at the scheduled time, not the tick time', () => {
    const s = tick(startedMatch(3).state, 95_000).state;
    assert.equal(s.phaseStartedAtMs, 90_000);
    assert.equal(s.phaseEndsAtMs, 270_000);
  });
  it('GAME-012 hiders win when seek time runs out', () => {
    const t = tick(seekPhase(), 270_000);
    assert.ok(t.effects.some((e) => e.type === 'round_ended' && e.winner === 'hiders'));
  });
  it('GAME-013 seekers win when every hider is found', () => {
    let s = seekPhase(3);
    s = tag(s, 'p0', 'p1', 100_000).state;
    const t = tag(s, 'p0', 'p2', 101_500);
    assert.equal(t.state.lastWinner, 'seekers');
  });
  it('GAME-014 all hiders confirming shortens the hide phase to allConfirmedGraceMs', () => {
    let s = startedMatch(3).state;
    s = reduce(s, { type: 'hide_confirmed', playerId: 'p1', atMs: 10_000 }).state;
    s = reduce(s, { type: 'hide_confirmed', playerId: 'p2', atMs: 20_000 }).state;
    assert.equal(s.phaseEndsAtMs, 23_000);
    assert.ok(s.players.filter((p) => p.role === 'hider').every((p) => p.hideConfirmed));
  });
  it('GAME-015 seekers cannot confirm hiding', () => {
    const t = reduce(startedMatch(3).state, { type: 'hide_confirmed', playerId: 'p0', atMs: 1 });
    assert.equal(t.effects[0]?.type, 'rejected');
  });
  it('GAME-016 the match ends after the configured number of rounds', () => {
    let s = startedMatch(3, { rounds: 1 }).state;
    for (const at of [90_000, 270_000]) s = tick(s, at).state;
    assert.equal(tick(s, 280_000).state.phase, 'ended');
  });
  it('GAME-017 roles rotate so every player seeks once in an automatic-length match', () => {
    let s = startedMatch(3).state;
    const seekers = [idsWithRole(s, 'seeker')[0]];
    for (let r = 0; r < 2; r++) {
      for (const d of [90_000, 180_000, 10_000]) s = tick(s, s.phaseEndsAtMs ?? d).state;
      seekers.push(idsWithRole(s, 'seeker')[0]);
    }
    assert.deepEqual(seekers, ['p0', 'p1', 'p2']);
  });
});

describe('GAME tagging rules', () => {
  it('GAME-020 a correct tag marks the hider found at that time', () => {
    const s = tag(seekPhase(), 'p0', 'p2', 120_000).state;
    const p2 = s.players.find((p) => p.id === 'p2')!;
    assert.equal(p2.found, true);
    assert.equal(p2.foundAtMs, 120_000);
  });
  it('GAME-021 tags outside the seek phase are rejected', () => {
    assert.equal(tag(startedMatch(3).state, 'p0', 'p1', 1).effects[0]?.type, 'rejected');
  });
  it('GAME-022 a wrong tag costs wrongTagPenaltyMs of seek time', () => {
    const t = tag(seekPhase(), 'p0', null, 100_000);
    assert.equal(t.state.phaseEndsAtMs, 265_000);
    assert.ok(t.effects.some((e) => e.type === 'timer_penalty' && e.penaltyMs === 5_000));
  });
  it('GAME-023 penalties never move the end before the current time', () => {
    const t = tag(seekPhase(4, { wrongTagPenaltyMs: 60_000 }), 'p0', null, 260_000);
    assert.equal(t.state.phaseEndsAtMs, 260_000);
  });
  it('GAME-024 tags within tagCooldownMs of the previous tag are rejected', () => {
    let s = seekPhase();
    s = tag(s, 'p0', null, 100_000).state;
    const t = tag(s, 'p0', 'p1', 100_500);
    assert.deepEqual(t.effects[0], { type: 'rejected', reason: 'cooldown', event: 'tag_resolved' });
  });
  it('GAME-025 tagging an already-found hider is rejected without penalty', () => {
    let s = seekPhase();
    s = tag(s, 'p0', 'p1', 100_000).state;
    const t = tag(s, 'p0', 'p1', 102_000);
    assert.equal(t.state.phaseEndsAtMs, s.phaseEndsAtMs);
  });
  it('GAME-026 a hider moving during seek shimmers for wetPaintMs', () => {
    const t = reduce(seekPhase(), { type: 'hider_moved', playerId: 'p1', atMs: 100_000 });
    assert.equal(t.state.players.find((p) => p.id === 'p1')?.wetUntilMs, 104_000);
    assert.ok(t.effects.some((e) => e.type === 'wet_paint' && e.untilMs === 104_000));
  });
  it('GAME-027 hider movement during hide does not cause shimmer', () => {
    const t = reduce(startedMatch(3).state, { type: 'hider_moved', playerId: 'p1', atMs: 1_000 });
    assert.equal(t.state.players.find((p) => p.id === 'p1')?.wetUntilMs, null);
  });
});

describe('GAME connections', () => {
  it('GAME-030 a disconnected player is kept for reconnectGraceMs', () => {
    let s = seekPhase();
    s = reduce(s, { type: 'player_disconnected', playerId: 'p2', atMs: 100_000 }).state;
    assert.equal(s.players.find((p) => p.id === 'p2')?.connected, false);
    s = reduce(s, { type: 'player_reconnected', playerId: 'p2', atMs: 120_000 }).state;
    assert.equal(s.players.find((p) => p.id === 'p2')?.connected, true);
  });
  it('GAME-031 a player not back within the grace period is removed', () => {
    let s = seekPhase();
    s = reduce(s, { type: 'player_disconnected', playerId: 'p2', atMs: 100_000 }).state;
    const t = tick(s, 130_000);
    assert.equal(t.state.players.some((p) => p.id === 'p2'), false);
    assert.ok(t.effects.some((e) => e.type === 'player_removed' && e.reason === 'timeout'));
  });
  it('GAME-032 if every seeker leaves, the hiders win the round', () => {
    const t = reduce(seekPhase(), { type: 'player_left', playerId: 'p0', atMs: 100_000 });
    assert.equal(t.state.phase, 'results');
    assert.equal(t.state.lastWinner, 'hiders');
  });
  it('GAME-033 if the last unfound hider leaves, the seekers win', () => {
    let s = seekPhase(3);
    s = tag(s, 'p0', 'p1', 100_000).state;
    const t = reduce(s, { type: 'player_left', playerId: 'p2', atMs: 101_000 });
    assert.equal(t.state.lastWinner, 'seekers');
  });
  it('GAME-034 the match ends when fewer than minPlayers remain', () => {
    let s = seekPhase(3);
    s = reduce(s, { type: 'player_left', playerId: 'p1', atMs: 100_000 }).state;
    const t = reduce(s, { type: 'player_left', playerId: 'p2', atMs: 100_001 });
    assert.equal(t.state.phase, 'ended');
  });
  it('GAME-035 disconnects in the lobby behave like leaving', () => {
    const t = reduce(lobbyWith(3), { type: 'player_disconnected', playerId: 'p2', atMs: 1 });
    assert.equal(t.state.players.length, 2);
  });
  it('GAME-036 event folding is pure and replayable', () => {
    const events = [
      { type: 'player_joined', playerId: 'a', name: 'A', atMs: 0 },
      { type: 'player_joined', playerId: 'b', name: 'B', atMs: 0 },
    ] as const;
    assert.deepEqual(reduceAll(createMatch(), events), reduceAll(createMatch(), events));
  });
});
