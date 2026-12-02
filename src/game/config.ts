import type { MatchConfig } from './types.js';

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  minPlayers: 2,
  maxPlayers: 10,
  countdownMs: 5_000,
  hideMs: 90_000,
  seekMs: 180_000,
  resultsMs: 10_000,
  rounds: null,
  wrongTagPenaltyMs: 5_000,
  reconnectGraceMs: 30_000,
  tagCooldownMs: 1_000,
  wetPaintMs: 4_000,
  allConfirmedGraceMs: 3_000,
};

export const MAX_ROUNDS = 10;

/** Validates a config, throwing RangeError with a precise message on failure. */
export function validateMatchConfig(c: MatchConfig): MatchConfig {
  const intIn = (name: string, v: number, lo: number, hi: number): void => {
    if (!Number.isInteger(v) || v < lo || v > hi) throw new RangeError(`MatchConfig.${name} must be an integer in [${lo}, ${hi}], got ${v}`);
  };
  intIn('minPlayers', c.minPlayers, 2, 10);
  intIn('maxPlayers', c.maxPlayers, c.minPlayers, 10);
  intIn('countdownMs', c.countdownMs, 0, 60_000);
  intIn('hideMs', c.hideMs, 10_000, 600_000);
  intIn('seekMs', c.seekMs, 10_000, 900_000);
  intIn('resultsMs', c.resultsMs, 1_000, 120_000);
  intIn('wrongTagPenaltyMs', c.wrongTagPenaltyMs, 0, 60_000);
  intIn('reconnectGraceMs', c.reconnectGraceMs, 0, 300_000);
  intIn('tagCooldownMs', c.tagCooldownMs, 0, 10_000);
  intIn('wetPaintMs', c.wetPaintMs, 0, 30_000);
  intIn('allConfirmedGraceMs', c.allConfirmedGraceMs, 0, 60_000);
  if (c.rounds !== null) intIn('rounds', c.rounds, 1, MAX_ROUNDS);
  return c;
}
