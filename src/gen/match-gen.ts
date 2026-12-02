/**
 * Seeded generator for 64-player match scripts: the exact per-tick input of
 * every player for a whole round (hide phase with painting, seek phase with
 * movement and tags). Scripts drive the deterministic simulation, the
 * replay corpus and the benchmarks. SPEC GEN-010..GEN-014.
 */
import { createRng } from '../util/rng.js';

export const TICK_HZ = 30;
export const HIDE_TICKS = 90 * TICK_HZ;
export const SEEK_TICKS = 180 * TICK_HZ;
export const ROUND_TICKS = HIDE_TICKS + SEEK_TICKS;
/** Int16 fields per player per tick (GEN-011). */
export const INPUT_STRIDE = 8;

export const enum InputField {
  MoveX = 0,
  MoveZ = 1,
  YawDelta = 2,
  PitchDelta = 3,
  Action = 4,
  PaintU = 5,
  PaintV = 6,
  Arg = 7,
}

/** Action codes in InputField.Action. */
export const ACTION_NONE = 0;
export const ACTION_PAINT = 1;
export const ACTION_FILL = 2;
export const ACTION_POSE = 3;
export const ACTION_TAG = 4;

export interface MatchParams {
  readonly seed: number;
  readonly players: number;
  readonly ticks: number;
  /** Players 0..seekers-1 seek; the rest hide. */
  readonly seekers: number;
}

export interface MatchScript {
  readonly params: MatchParams;
  /** ticks * players * INPUT_STRIDE values, tick-major then player. */
  readonly inputs: Int16Array;
}

function validate(p: MatchParams): void {
  if (!Number.isInteger(p.seed)) throw new RangeError('match: seed must be an integer');
  if (!Number.isInteger(p.players) || p.players < 2 || p.players > 64) throw new RangeError('match: players must be 2..64');
  if (!Number.isInteger(p.ticks) || p.ticks < 1 || p.ticks > ROUND_TICKS) throw new RangeError(`match: ticks must be 1..${ROUND_TICKS}`);
  if (!Number.isInteger(p.seekers) || p.seekers < 1 || p.seekers >= p.players) throw new RangeError('match: seekers must be 1..players-1');
}

/** Default round: 64 players, 16 seekers, full length. */
export function defaultMatchParams(seed: number): MatchParams {
  return { seed, players: 64, ticks: ROUND_TICKS, seekers: 16 };
}

export function generateMatchScript(params: MatchParams): MatchScript {
  validate(params);
  const rng = createRng(params.seed ^ 0x5bd1e995);
  const inputs = new Int16Array(params.ticks * params.players * INPUT_STRIDE);
  for (let t = 0; t < params.ticks; t++) {
    const hiding = t < HIDE_TICKS;
    for (let p = 0; p < params.players; p++) {
      const o = (t * params.players + p) * INPUT_STRIDE;
      const seeker = p < params.seekers;
      if (hiding && seeker) continue; // seekers are frozen and blind while hiders hide
      const r = rng.next();
      inputs[o + InputField.MoveX] = Math.round((rng.next() * 2 - 1) * 127);
      inputs[o + InputField.MoveZ] = Math.round((rng.next() * 2 - 1) * 127);
      inputs[o + InputField.YawDelta] = rng.nextInt(61) - 30;
      inputs[o + InputField.PitchDelta] = rng.nextInt(21) - 10;
      if (hiding) {
        const action = r < 0.55 ? ACTION_PAINT : r < 0.6 ? ACTION_FILL : r < 0.62 ? ACTION_POSE : ACTION_NONE;
        inputs[o + InputField.Action] = action;
        inputs[o + InputField.PaintU] = rng.nextInt(4096);
        inputs[o + InputField.PaintV] = rng.nextInt(4096);
        inputs[o + InputField.Arg] = rng.nextInt(256);
      } else if (seeker && r < 0.01) {
        inputs[o + InputField.Action] = ACTION_TAG;
      }
    }
  }
  return { params, inputs };
}

/** The input record of one player at one tick (a copy). */
export function inputAt(s: MatchScript, tick: number, player: number): Int16Array {
  const o = (tick * s.params.players + player) * INPUT_STRIDE;
  return s.inputs.slice(o, o + INPUT_STRIDE);
}
