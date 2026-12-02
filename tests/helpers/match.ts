import { createMatch, reduce, reduceAll } from '../../src/game/machine.js';
import type { MatchConfig, MatchEvent, MatchState, Transition } from '../../src/game/types.js';

/** Builds a lobby with n ready players p0..p(n-1). countdownMs defaults to 0 (no countdown phase). */
export function lobbyWith(n: number, config: Partial<MatchConfig> = {}): MatchState {
  const events: MatchEvent[] = [];
  for (let i = 0; i < n; i++) events.push({ type: 'player_joined', playerId: `p${i}`, name: `Player ${i}`, atMs: 0 });
  for (let i = 0; i < n; i++) events.push({ type: 'set_ready', playerId: `p${i}`, ready: true, atMs: 0 });
  return reduceAll(createMatch({ countdownMs: 0, ...config }), events).state;
}

/** Lobby of n players with the match started at t = 0 (host p0). */
export function startedMatch(n: number, config: Partial<MatchConfig> = {}): Transition {
  return reduce(lobbyWith(n, config), { type: 'start_requested', playerId: 'p0', atMs: 0 });
}

export function tick(s: MatchState, atMs: number): Transition {
  return reduce(s, { type: 'tick', atMs });
}

export function idsWithRole(s: MatchState, role: 'hider' | 'seeker'): string[] {
  return s.players.filter((p) => p.role === role).map((p) => p.id);
}
