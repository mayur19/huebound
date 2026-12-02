/**
 * Frame replays: a recorded match reduced to its seeds plus checkpoints that
 * pin down, bit for bit, what the renderer drew and what the camouflage
 * judge scored. Re-running the match from the seeds MUST reproduce every
 * checkpoint exactly; a single differing pixel or a score that differs in
 * the last bit fails the replay. SPEC FREP-001..FREP-010.
 */
import type { Frame, PixelDifference } from '../core/frame.js';
import { firstDifference, frameHash } from '../core/frame.js';
import { notImplemented } from '../util/errors.js';

export const FRAME_REPLAY_FORMAT = 'huebound-frame-replay';
export const FRAME_REPLAY_VERSION = 1;

export interface FrameReplayHeader {
  readonly format: typeof FRAME_REPLAY_FORMAT;
  readonly version: typeof FRAME_REPLAY_VERSION;
  readonly sceneSeed: number;
  readonly triangles: number;
  readonly matchSeed: number;
  readonly players: number;
  readonly seekers: number;
  readonly ticks: number;
  readonly width: number;
  readonly height: number;
  /** A checkpoint is recorded every this many ticks, starting at tick 0. */
  readonly checkpointEvery: number;
}

export interface Checkpoint {
  readonly tick: number;
  /** frameHash() of the spectator view at this tick. */
  readonly frameHash: string;
  /** Camouflage score of each hider, as 16-hex-digit IEEE-754 bit patterns. */
  readonly scores: readonly string[];
  /** Optional full frame for golden replays: RGBA8 as base64, for pixel-level diffs. */
  readonly rgba?: string;
}

export interface FrameReplay {
  readonly header: FrameReplayHeader;
  readonly checkpoints: readonly Checkpoint[];
}

export interface CheckpointOutput {
  readonly frame: Frame;
  readonly scores: readonly number[];
}

/** Something that can re-run a match deterministically and stop at ticks. */
export interface MatchRunner {
  /** Advances to `tick` (non-decreasing between calls) and returns what was drawn and scored. */
  runTo(tick: number): CheckpointOutput;
}

export type ReplayMismatch =
  | { readonly kind: 'frame'; readonly tick: number; readonly expectedHash: string; readonly actualHash: string; readonly pixel: PixelDifference | null }
  | { readonly kind: 'score'; readonly tick: number; readonly hider: number; readonly expected: string; readonly actual: string }
  | { readonly kind: 'error'; readonly tick: number; readonly message: string };

export interface VerifyResult {
  readonly ok: boolean;
  readonly checkpointsChecked: number;
  readonly mismatches: readonly ReplayMismatch[];
}

/** Bit-exact float64 encoding (FREP-003). */
export function float64ToHex(x: number): string {
  const v = new DataView(new ArrayBuffer(8));
  v.setFloat64(0, x, false);
  return v.getUint32(0, false).toString(16).padStart(8, '0') + v.getUint32(4, false).toString(16).padStart(8, '0');
}

export function hexToFloat64(hex: string): number {
  if (!/^[0-9a-f]{16}$/.test(hex)) throw new RangeError(`hexToFloat64: bad value ${JSON.stringify(hex)}`);
  const v = new DataView(new ArrayBuffer(8));
  v.setUint32(0, parseInt(hex.slice(0, 8), 16), false);
  v.setUint32(4, parseInt(hex.slice(8), 16), false);
  return v.getFloat64(0, false);
}

/** JSON Lines: header, then one checkpoint per line, in tick order (FREP-002). */
export function serializeFrameReplay(r: FrameReplay): string {
  return [JSON.stringify(r.header), ...r.checkpoints.map((c) => JSON.stringify(c))].join('\n') + '\n';
}

type ParseResult = { readonly ok: true; readonly replay: FrameReplay } | { readonly ok: false; readonly error: string; readonly line: number };

function isPosInt(x: unknown): x is number {
  return typeof x === 'number' && Number.isInteger(x) && x > 0;
}

function checkHeader(h: Record<string, unknown>): string | null {
  if (h['format'] !== FRAME_REPLAY_FORMAT) return 'format';
  if (h['version'] !== FRAME_REPLAY_VERSION) return 'version';
  for (const k of ['triangles', 'players', 'seekers', 'ticks', 'width', 'height', 'checkpointEvery']) {
    if (!isPosInt(h[k])) return k;
  }
  for (const k of ['sceneSeed', 'matchSeed']) {
    if (typeof h[k] !== 'number' || !Number.isInteger(h[k])) return k;
  }
  return null;
}

function checkCheckpoint(c: Record<string, unknown>, h: FrameReplayHeader, prevTick: number): string | null {
  const tick = c['tick'];
  if (typeof tick !== 'number' || !Number.isInteger(tick) || tick < 0 || tick >= h.ticks) return 'tick';
  if (tick <= prevTick || tick % h.checkpointEvery !== 0) return 'tick order';
  if (typeof c['frameHash'] !== 'string' || !/^[0-9a-f]{64}$/.test(c['frameHash'])) return 'frameHash';
  const scores = c['scores'];
  if (!Array.isArray(scores) || scores.length !== h.players - h.seekers) return 'scores';
  if (!scores.every((s) => typeof s === 'string' && /^[0-9a-f]{16}$/.test(s))) return 'scores';
  if (c['rgba'] !== undefined && typeof c['rgba'] !== 'string') return 'rgba';
  return null;
}

export function parseFrameReplay(text: string): ParseResult {
  const lines = text.split('\n').filter((l, i, all) => l.length > 0 || i < all.length - 1);
  if (lines.length === 0) return { ok: false, error: 'empty replay', line: 1 };
  let header: FrameReplayHeader;
  try {
    const h = JSON.parse(lines[0]!) as Record<string, unknown>;
    const bad = checkHeader(h);
    if (bad) return { ok: false, error: `invalid header field: ${bad}`, line: 1 };
    header = h as unknown as FrameReplayHeader;
  } catch {
    return { ok: false, error: 'header is not JSON', line: 1 };
  }
  const checkpoints: Checkpoint[] = [];
  let prev = -1;
  for (let i = 1; i < lines.length; i++) {
    let c: Record<string, unknown>;
    try {
      c = JSON.parse(lines[i]!) as Record<string, unknown>;
    } catch {
      return { ok: false, error: 'checkpoint is not JSON', line: i + 1 };
    }
    const bad = checkCheckpoint(c, header, prev);
    if (bad) return { ok: false, error: `invalid checkpoint field: ${bad}`, line: i + 1 };
    prev = c['tick'] as number;
    checkpoints.push(c as unknown as Checkpoint);
  }
  return { ok: true, replay: { header, checkpoints } };
}

function decodeRgba(b64: string, width: number, height: number): Frame | null {
  const bin = atob(b64);
  if (bin.length !== width * height * 4) return null;
  const color = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) color[i] = bin.charCodeAt(i);
  return { width, height, color, depth: new Uint32Array(width * height) };
}

/** Compares one checkpoint against fresh output. Pure; used by the verifier and its tests. */
export function compareCheckpoint(h: FrameReplayHeader, c: Checkpoint, out: CheckpointOutput): readonly ReplayMismatch[] {
  const mismatches: ReplayMismatch[] = [];
  const actualHash = frameHash(out.frame);
  if (actualHash !== c.frameHash) {
    const golden = c.rgba ? decodeRgba(c.rgba, h.width, h.height) : null;
    const pixel = golden && golden.width === out.frame.width && golden.height === out.frame.height ? firstDifference(golden, out.frame) : null;
    mismatches.push({ kind: 'frame', tick: c.tick, expectedHash: c.frameHash, actualHash, pixel });
  }
  c.scores.forEach((expected, hider) => {
    const v = out.scores[hider];
    const actual = v === undefined ? 'missing' : float64ToHex(v);
    if (actual !== expected) mismatches.push({ kind: 'score', tick: c.tick, hider, expected, actual });
  });
  return mismatches;
}

/** Re-runs a replay and checks every checkpoint (FREP-005). Stops at the first failing checkpoint. */
export function verifyFrameReplay(r: FrameReplay, runner: MatchRunner): VerifyResult {
  let checked = 0;
  for (const c of r.checkpoints) {
    let out: CheckpointOutput;
    try {
      out = runner.runTo(c.tick);
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : String(e);
      return { ok: false, checkpointsChecked: checked, mismatches: [{ kind: 'error', tick: c.tick, message }] };
    }
    checked++;
    const m = compareCheckpoint(r.header, c, out);
    if (m.length > 0) return { ok: false, checkpointsChecked: checked, mismatches: m };
  }
  return { ok: true, checkpointsChecked: checked, mismatches: [] };
}

/**
 * Builds a runner that regenerates the scene and match script from the
 * header, runs the deterministic 30 Hz simulation (movement, posing,
 * painting into per-character textures, tagging) and renders the spectator
 * view plus every hider's camouflage score at each checkpoint.
 */
export function createMatchRunner(h: FrameReplayHeader): MatchRunner {
  return notImplemented('HB-501', 'deterministic match runner');
}

/** Records a replay by running a match once (FREP-006). */
export function recordFrameReplay(h: FrameReplayHeader): FrameReplay {
  return notImplemented('HB-502', 'frame replay recorder');
}
