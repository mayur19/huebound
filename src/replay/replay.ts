import type { MatchConfig, MatchEvent, MatchState } from '../game/types.js';
import { notImplemented } from '../util/errors.js';

export const REPLAY_FORMAT = 'huebound-replay';
export const REPLAY_VERSION = 1;

export interface ReplayHeader {
  readonly format: typeof REPLAY_FORMAT;
  readonly version: typeof REPLAY_VERSION;
  readonly roomId: string;
  readonly seed: number;
  readonly config: MatchConfig;
  readonly startedAtMs: number;
}

export interface Replay {
  readonly header: ReplayHeader;
  /** Events in application order; atMs is non-decreasing. */
  readonly events: readonly MatchEvent[];
}

export function createReplay(header: Omit<ReplayHeader, 'format' | 'version'>): Replay {
  return notImplemented('HB-080', 'createReplay');
}

export function appendEvent(r: Replay, e: MatchEvent): Replay {
  return notImplemented('HB-080', 'appendEvent');
}

/** JSON Lines: header line then one event per line. SPEC REPLAY-002. */
export function serializeReplay(r: Replay): string {
  return notImplemented('HB-080', 'serializeReplay');
}

export function parseReplay(text: string): { readonly ok: true; readonly replay: Replay } | { readonly ok: false; readonly error: string; readonly line: number } {
  return notImplemented('HB-080', 'parseReplay');
}

/** Folds events with createMatch(header.config, startedAtMs) + reduce, stopping after events with atMs <= untilMs. SPEC REPLAY-003. */
export function replayState(r: Replay, untilMs?: number): MatchState {
  return notImplemented('HB-080', 'replayState');
}

/** sha256 hex of the canonical JSON (keys sorted recursively) of a state. SPEC REPLAY-004. */
export function stateHash(s: MatchState): string {
  return notImplemented('HB-080', 'stateHash');
}
