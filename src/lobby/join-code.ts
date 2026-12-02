import type { Rng } from '../util/rng.js';
import { notImplemented } from '../util/errors.js';

/** 31 symbols: no I, L, O, 0 or 1 to avoid misreading. */
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const JOIN_CODE_LENGTH = 6;

/** 6 symbols, each alphabet[rng.nextInt(31)]. SPEC LOBBY-001. */
export function generateJoinCode(rng: Rng): string {
  return notImplemented('HB-050', 'generateJoinCode');
}

/** Uppercases, strips spaces and dashes; returns null unless exactly 6 alphabet symbols remain. SPEC LOBBY-002. */
export function normalizeJoinCode(input: string): string | null {
  return notImplemented('HB-050', 'normalizeJoinCode');
}

/** Display form "ABC-DEF". */
export function formatJoinCode(code: string): string {
  return notImplemented('HB-050', 'formatJoinCode');
}
