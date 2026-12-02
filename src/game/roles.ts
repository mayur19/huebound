import { MAX_ROUNDS } from './config.js';
import type { Role } from './types.js';

/** Seekers per round: max(1, floor(n / 4)). */
export function seekerCount(playerCount: number): number {
  if (!Number.isInteger(playerCount) || playerCount < 2) throw new RangeError(`seekerCount: need >= 2 players, got ${playerCount}`);
  return Math.max(1, Math.floor(playerCount / 4));
}

/** Automatic round count: ceil(n / seekers), capped at MAX_ROUNDS. */
export function autoRoundCount(playerCount: number): number {
  return Math.min(MAX_ROUNDS, Math.ceil(playerCount / seekerCount(playerCount)));
}

/**
 * Deterministic role rotation. `orderedIds` must be sorted by join order.
 * In round r (1-based) the seekers are positions ((r-1)*k + j) mod n, j < k.
 */
export function assignRoles(orderedIds: readonly string[], round: number): ReadonlyMap<string, Role> {
  if (!Number.isInteger(round) || round < 1) throw new RangeError(`assignRoles: round must be >= 1, got ${round}`);
  const n = orderedIds.length;
  const k = seekerCount(n);
  const seekers = new Set<number>();
  for (let j = 0; j < k; j++) seekers.add(((round - 1) * k + j) % n);
  return new Map(orderedIds.map((id, i) => [id, seekers.has(i) ? 'seeker' : 'hider'] as const));
}
