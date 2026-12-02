import type { Vec3 } from '../math/vec3.js';
import type { Mesh } from '../mesh/mesh.js';
import type { Ray } from './raycast.js';
import { notImplemented } from '../util/errors.js';

export const TAG_RANGE_M = 6;
export const MAX_REWIND_MS = 250;
export const HISTORY_WINDOW_MS = 1000;

export interface HiderBody {
  readonly playerId: string;
  /** Posed mesh in world space. */
  readonly mesh: Mesh;
}

export interface TagResult {
  readonly targetId: string | null;
  readonly distance: number | null;
}

/** A tag hits the nearest hider whose mesh is hit before any room geometry, within TAG_RANGE_M. SPEC TAG-002..TAG-004. */
export function resolveTag(ray: Ray, hiders: readonly HiderBody[], room: Mesh): TagResult {
  return notImplemented('HB-044', 'resolveTag');
}

export interface BodySnapshot {
  readonly playerId: string;
  readonly position: Vec3;
  readonly yaw: number;
}

export interface SnapshotHistory {
  readonly entries: readonly { readonly timeMs: number; readonly bodies: readonly BodySnapshot[] }[];
}

export function createSnapshotHistory(): SnapshotHistory {
  return notImplemented('HB-045', 'createSnapshotHistory');
}

/** Appends a snapshot (times must increase) and drops entries older than HISTORY_WINDOW_MS. SPEC TAG-010. */
export function recordSnapshot(h: SnapshotHistory, timeMs: number, bodies: readonly BodySnapshot[]): SnapshotHistory {
  return notImplemented('HB-045', 'recordSnapshot');
}

/** Bodies at timeMs, linearly interpolated (yaw along the shortest arc), clamped to the stored range. SPEC TAG-011. */
export function sampleHistory(h: SnapshotHistory, timeMs: number): readonly BodySnapshot[] {
  return notImplemented('HB-045', 'sampleHistory');
}

/** Server rewind time for a tag: max(serverNow - MAX_REWIND_MS, serverNow - rttMs/2 - interpDelayMs). SPEC TAG-012. */
export function rewindTime(serverNowMs: number, rttMs: number, interpDelayMs: number): number {
  return notImplemented('HB-045', 'rewindTime');
}
