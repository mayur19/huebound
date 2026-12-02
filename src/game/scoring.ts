import { notImplemented } from '../util/errors.js';
import type { Winner } from './types.js';

export interface HiderRecord {
  readonly id: string;
  /** Milliseconds after seek start when found; null if never found. */
  readonly foundAtMs: number | null;
  /** Camouflage score 0..100 measured at seek start. */
  readonly camoScore: number;
}

export interface SeekerRecord {
  readonly id: string;
  /** Seek-relative times of correct tags. */
  readonly correctTagsMs: readonly number[];
  readonly wrongTags: number;
}

export interface RoundRecord {
  readonly seekMs: number;
  readonly winner: Winner;
  readonly hiders: readonly HiderRecord[];
  readonly seekers: readonly SeekerRecord[];
}

export interface PlayerRoundScore {
  readonly survival: number;
  readonly survivalBonus: number;
  readonly camo: number;
  readonly finds: number;
  readonly penalties: number;
  readonly teamBonus: number;
  readonly accuracy: number;
  /** Sum of the above, floored at 0. */
  readonly total: number;
}

/** Exact round scoring of SPEC SCORE-001..SCORE-008. */
export function scoreRound(record: RoundRecord): ReadonlyMap<string, PlayerRoundScore> {
  return notImplemented('HB-034', 'scoreRound');
}

export interface Standing {
  readonly id: string;
  readonly total: number;
  readonly roundsSurvived: number;
  readonly joinOrder: number;
}

/** Final ranking: total desc, then roundsSurvived desc, then joinOrder asc. SPEC SCORE-009. */
export function rankStandings(standings: readonly Standing[]): readonly Standing[] {
  return notImplemented('HB-034', 'rankStandings');
}
