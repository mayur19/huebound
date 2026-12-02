/**
 * Deterministic 32-bit PRNG (mulberry32). Every system that must be
 * reproducible (bots, join codes, replays, procedural rooms) takes an Rng
 * instead of calling Math.random().
 */
export interface Rng {
  /** Returns a float in [0, 1). */
  next(): number;
  /** Returns an integer in [0, maxExclusive). */
  nextInt(maxExclusive: number): number;
  /** Current internal state; feeding it to createRng resumes the sequence. */
  state(): number;
}

export function createRng(seed: number): Rng {
  if (!Number.isFinite(seed)) {
    throw new RangeError(`createRng: seed must be finite, got ${seed}`);
  }
  let s = seed >>> 0;
  const nextU32 = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  return {
    next: () => nextU32() / 4294967296,
    nextInt: (maxExclusive: number) => {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
        throw new RangeError(`nextInt: maxExclusive must be a positive integer, got ${maxExclusive}`);
      }
      return Math.floor((nextU32() / 4294967296) * maxExclusive);
    },
    state: () => s,
  };
}
