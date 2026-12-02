import { DEFAULT_MATCH_CONFIG, validateMatchConfig } from './config.js';
import { activeHiders, findPlayer, hostId, orderedPlayerIds, updatePlayer } from './players.js';
import { assignRoles, autoRoundCount } from './roles.js';
import type { MatchConfig, MatchEffect, MatchEvent, MatchState, Phase, PlayerState, RejectReason, Transition, Winner } from './types.js';

/**
 * Authoritative match state machine as a pure reducer:
 *   lobby -> hide -> seek -> results -> (hide of next round | ended)
 * See docs/SPEC.md section GAME. Unimplemented rules are tracked in
 * docs/TASKS.md (countdown, wrong-tag penalty, reconnection, scoring...).
 */
export function createMatch(config: Partial<MatchConfig> = {}, nowMs = 0): MatchState {
  return {
    config: validateMatchConfig({ ...DEFAULT_MATCH_CONFIG, ...config }),
    phase: 'lobby',
    round: 0,
    totalRounds: 0,
    phaseStartedAtMs: nowMs,
    phaseEndsAtMs: null,
    players: [],
    nextJoinOrder: 0,
    lastWinner: null,
  };
}

function reject(state: MatchState, event: MatchEvent, reason: RejectReason): Transition {
  return { state, effects: [{ type: 'rejected', reason, event: event.type }] };
}

function phaseDuration(c: MatchConfig, phase: Phase): number | null {
  switch (phase) {
    case 'hide': return c.hideMs;
    case 'seek': return c.seekMs;
    case 'results': return c.resultsMs;
    default: return null;
  }
}

function enterPhase(s: MatchState, phase: Phase, atMs: number, round = s.round): Transition {
  const d = phaseDuration(s.config, phase);
  const state: MatchState = { ...s, phase, round, phaseStartedAtMs: atMs, phaseEndsAtMs: d === null ? null : atMs + d };
  return { state, effects: [{ type: 'phase_changed', phase, round }] };
}

function startRound(s: MatchState, round: number, atMs: number): Transition {
  const roles = assignRoles(orderedPlayerIds(s), round);
  const withRoles: MatchState = {
    ...s,
    players: s.players.map((p) => ({ ...p, role: roles.get(p.id) ?? 'spectator', found: false, foundAtMs: null })),
  };
  return enterPhase(withRoles, 'hide', atMs, round);
}

function endRound(s: MatchState, winner: Winner, atMs: number): Transition {
  const t = enterPhase({ ...s, lastWinner: winner }, 'results', atMs);
  return { state: t.state, effects: [{ type: 'round_ended', round: s.round, winner }, ...t.effects] };
}

function onJoin(s: MatchState, e: Extract<MatchEvent, { type: 'player_joined' }>): Transition {
  if (findPlayer(s, e.playerId)) return reject(s, e, 'duplicate_player');
  if (s.players.length >= s.config.maxPlayers) return reject(s, e, 'lobby_full');
  if (s.phase !== 'lobby') return reject(s, e, 'wrong_phase');
  const player: PlayerState = {
    id: e.playerId, name: e.name, joinOrder: s.nextJoinOrder, connected: true, ready: false, role: 'spectator',
    found: false, foundAtMs: null, score: 0, hideConfirmed: false, wetUntilMs: null, disconnectedAtMs: null, lastTagAtMs: null,
  };
  return { state: { ...s, players: [...s.players, player], nextJoinOrder: s.nextJoinOrder + 1 }, effects: [] };
}

function onLeave(s: MatchState, e: Extract<MatchEvent, { type: 'player_left' }>): Transition {
  if (!findPlayer(s, e.playerId)) return reject(s, e, 'unknown_player');
  return { state: { ...s, players: s.players.filter((p) => p.id !== e.playerId) }, effects: [] };
}

function onReady(s: MatchState, e: Extract<MatchEvent, { type: 'set_ready' }>): Transition {
  if (!findPlayer(s, e.playerId)) return reject(s, e, 'unknown_player');
  if (s.phase !== 'lobby') return reject(s, e, 'wrong_phase');
  return { state: updatePlayer(s, e.playerId, { ready: e.ready }), effects: [] };
}

function onStart(s: MatchState, e: Extract<MatchEvent, { type: 'start_requested' }>): Transition {
  if (s.phase !== 'lobby') return reject(s, e, 'wrong_phase');
  if (hostId(s) !== e.playerId) return reject(s, e, 'not_host');
  if (s.players.length < s.config.minPlayers) return reject(s, e, 'not_enough_players');
  if (!s.players.every((p) => p.ready)) return reject(s, e, 'not_all_ready');
  const totalRounds = s.config.rounds ?? autoRoundCount(s.players.length);
  // HB-030: a countdown phase of config.countdownMs must precede round 1 when countdownMs > 0.
  return startRound({ ...s, totalRounds }, 1, e.atMs);
}

function onTag(s: MatchState, e: Extract<MatchEvent, { type: 'tag_resolved' }>): Transition {
  if (s.phase !== 'seek') return reject(s, e, 'wrong_phase');
  const seeker = findPlayer(s, e.seekerId);
  if (!seeker) return reject(s, e, 'unknown_player');
  if (seeker.role !== 'seeker') return reject(s, e, 'not_a_seeker');
  const target = e.targetId === null ? undefined : findPlayer(s, e.targetId);
  if (!target || target.role !== 'hider') {
    // HB-031: wrong tags must apply the timer penalty and score deduction.
    return { state: s, effects: [{ type: 'wrong_tag', seekerId: e.seekerId, atMs: e.atMs }] };
  }
  if (target.found) return reject(s, e, 'already_found');
  const next = updatePlayer(s, target.id, { found: true, foundAtMs: e.atMs });
  const found: MatchEffect = { type: 'hider_found', hiderId: target.id, seekerId: e.seekerId, atMs: e.atMs };
  if (activeHiders(next).every((h) => h.found)) {
    const t = endRound(next, 'seekers', e.atMs);
    return { state: t.state, effects: [found, ...t.effects] };
  }
  return { state: next, effects: [found] };
}

function onTick(s: MatchState, atMs: number): Transition {
  if (s.phaseEndsAtMs === null || atMs < s.phaseEndsAtMs) return { state: s, effects: [] };
  const at = s.phaseEndsAtMs;
  switch (s.phase) {
    case 'hide':
      return enterPhase(s, 'seek', at);
    case 'seek':
      return endRound(s, 'hiders', at);
    case 'results':
      if (s.round >= s.totalRounds) {
        const t = enterPhase(s, 'ended', at);
        return { state: t.state, effects: [...t.effects, { type: 'match_ended' }] };
      }
      return startRound(s, s.round + 1, at);
    default:
      return { state: s, effects: [] };
  }
}

/** Applies one event. Never throws for well-typed events; invalid ones yield a `rejected` effect. */
export function reduce(s: MatchState, e: MatchEvent): Transition {
  switch (e.type) {
    case 'player_joined': return onJoin(s, e);
    case 'player_left': return onLeave(s, e);
    case 'set_ready': return onReady(s, e);
    case 'start_requested': return onStart(s, e);
    case 'tag_resolved': return onTag(s, e);
    case 'tick': return onTick(s, e.atMs);
    // Not implemented yet: wet paint (HB-031), hide confirmation (HB-032), reconnection (HB-033).
    case 'player_disconnected':
    case 'player_reconnected':
    case 'hide_confirmed':
    case 'hider_moved':
      return { state: s, effects: [] };
  }
}

/** Folds a list of events, concatenating effects. Ticks are processed one phase step at a time. */
export function reduceAll(s: MatchState, events: readonly MatchEvent[]): Transition {
  return events.reduce<Transition>((acc, e) => {
    const t = reduce(acc.state, e);
    return { state: t.state, effects: [...acc.effects, ...t.effects] };
  }, { state: s, effects: [] });
}

/** Milliseconds left in the current phase (0 when the phase has no timer). */
export function timeRemaining(s: MatchState, nowMs: number): number {
  return s.phaseEndsAtMs === null ? 0 : Math.max(0, s.phaseEndsAtMs - nowMs);
}
