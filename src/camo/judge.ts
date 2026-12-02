/**
 * Match-scale camouflage judge. For every hider in a 64-player arena it
 * renders the standard seeker viewpoints plus every live seeker's actual
 * view, derives the hider's mask from an ID pass, and applies the
 * single-view metric (colour, structure, edge) to each. Scores MUST be
 * bit-identical across runs, machines and worker counts because they are
 * pinned in frame replays. SPEC JUDGE-001..JUDGE-008.
 */
import type { Camera } from '../render/camera.js';
import type { GeneratedScene } from '../gen/scene-gen.js';
import { notImplemented } from '../util/errors.js';

export interface JudgeInput {
  readonly scene: GeneratedScene;
  /** Live seeker cameras this tick. */
  readonly seekers: readonly Camera[];
  /** Ids of the characters that are hiding. */
  readonly hiders: readonly number[];
  /** Per-character paint textures (RGBA8, square, power of two), indexed by character id. */
  readonly paint: readonly Uint8Array[];
}

export interface HiderVerdict {
  readonly hider: number;
  /** Final score in [0, 100]. */
  readonly score: number;
  /** Score from each view, standard viewpoints first, then seekers in input order. */
  readonly views: readonly number[];
  /** Seekers for which the hider covers at least CAMO_MIN_PIXELS pixels. */
  readonly visibleTo: readonly number[];
}

export interface JudgeOptions {
  readonly workers?: number;
  /** View resolution; defaults to 160x90 (CAMO-008). */
  readonly viewWidth?: number;
  readonly viewHeight?: number;
}

/** Scores every hider. Budget: 48 hiders x (8 + 16) views in under 1 s on 4 cores (PERF R02). */
export function judgeTick(input: JudgeInput, opts: JudgeOptions = {}): readonly HiderVerdict[] {
  return notImplemented('HB-306', 'match-scale camouflage judge');
}

/** Incremental variant: rescores only hiders whose paint, pose or surroundings changed since `previous`. */
export function judgeTickIncremental(input: JudgeInput, previous: readonly HiderVerdict[], opts: JudgeOptions = {}): readonly HiderVerdict[] {
  return notImplemented('HB-308', 'incremental camouflage judging');
}
