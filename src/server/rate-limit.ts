import { notImplemented } from '../util/errors.js';

export interface TokenBucket {
  readonly capacity: number;
  readonly refillPerSec: number;
  readonly tokens: number;
  readonly updatedAtMs: number;
}

/** Limits from SPEC SEC-002. */
export const LIMITS = {
  chat: { capacity: 5, refillPerSec: 0.5 },
  input: { capacity: 120, refillPerSec: 60 },
  tag: { capacity: 2, refillPerSec: 2 },
  paint: { capacity: 30, refillPerSec: 15 },
} as const;

export function createBucket(capacity: number, refillPerSec: number, nowMs: number): TokenBucket {
  return notImplemented('HB-055', 'createBucket');
}

/** Refills continuously (tokens = min(capacity, tokens + elapsed*rate)), then takes `cost` if available. */
export function tryTake(b: TokenBucket, nowMs: number, cost?: number): { readonly bucket: TokenBucket; readonly allowed: boolean } {
  return notImplemented('HB-055', 'tryTake');
}
