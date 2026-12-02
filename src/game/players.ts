import type { MatchState, PlayerState } from './types.js';

export function findPlayer(s: MatchState, id: string): PlayerState | undefined {
  return s.players.find((p) => p.id === id);
}

export function updatePlayer(s: MatchState, id: string, patch: Partial<PlayerState>): MatchState {
  return { ...s, players: s.players.map((p) => (p.id === id ? { ...p, ...patch } : p)) };
}

/** Host = connected player with the lowest join order. */
export function hostId(s: MatchState): string | null {
  const connected = s.players.filter((p) => p.connected);
  if (connected.length === 0) return null;
  return connected.reduce((a, b) => (a.joinOrder <= b.joinOrder ? a : b)).id;
}

export function orderedPlayerIds(s: MatchState): readonly string[] {
  return [...s.players].sort((a, b) => a.joinOrder - b.joinOrder).map((p) => p.id);
}

export function activeHiders(s: MatchState): readonly PlayerState[] {
  return s.players.filter((p) => p.role === 'hider');
}
