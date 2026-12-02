import type { Vec3 } from '../math/vec3.js';
import type { Mesh } from '../mesh/mesh.js';
import type { RoomDef } from '../rooms/room.js';
import { notImplemented } from '../util/errors.js';

export const CAMO_BAND_RADIUS = 3;
export const CAMO_MIN_PIXELS = 16;
export const CAMO_VIEW_COUNT = 8;
export const CAMO_VIEW_WIDTH = 160;
export const CAMO_VIEW_HEIGHT = 90;

export interface CamoImages {
  readonly width: number;
  readonly height: number;
  /** Render with the hider (RGBA8). */
  readonly full: Uint8Array | Uint8ClampedArray;
  /** Render without the hider, same camera (RGBA8). */
  readonly background: Uint8Array | Uint8ClampedArray;
  /** 1 where the hider is the front-most surface in `full`. */
  readonly mask: Uint8Array;
}

export interface CamoBreakdown {
  /** C = exp(-meanDeltaE00 / 10) over the mask. */
  readonly color: number;
  /** S = clamp(mean SSIM over mask U band, 0, 1). */
  readonly structure: number;
  /** E = exp(-meanEdgeDelta / 10) over mask/band neighbour pairs. */
  readonly edge: number;
  /** 100 * (0.5 C + 0.3 S + 0.2 E), or 100 when occluded. */
  readonly score: number;
  readonly maskPixels: number;
  /** True when maskPixels < CAMO_MIN_PIXELS. */
  readonly occluded: boolean;
}

/** Single-view camouflage metric from pre-rendered images. SPEC CAMO-001..CAMO-007. */
export function camouflageFromImages(img: CamoImages): CamoBreakdown {
  return notImplemented('HB-013', 'camouflageFromImages');
}

export interface CamoScene {
  readonly room: RoomDef;
  /** Hider mesh already posed, painted and placed in world space. */
  readonly hider: Mesh;
  /** Point the 8 standard viewpoints look at (usually the hider's bounding-box centre). */
  readonly focus: Vec3;
}

export interface CamoResult {
  readonly views: readonly CamoBreakdown[];
  /** 0.5 * mean(view scores) + 0.5 * min(view scores). */
  readonly score: number;
}

/** Multi-view metric from the 8 standard seeker viewpoints. SPEC CAMO-008..CAMO-010. */
export function camouflageScore(scene: CamoScene): CamoResult {
  return notImplemented('HB-014', 'camouflageScore');
}

/** The 8 standard viewpoints: ring of radius 3 m at height 1.6 m, azimuths k*45 deg, clamped inside the room. SPEC CAMO-008. */
export function standardViewpoints(room: RoomDef, focus: Vec3): readonly Vec3[] {
  return notImplemented('HB-014', 'standardViewpoints');
}
