import type { Vec3 } from '../math/vec3.js';
import type { Aabb } from '../rooms/room.js';
import { notImplemented } from '../util/errors.js';

export const PLAYER_RADIUS = 0.3;
export const PLAYER_HEIGHT = 1.8;
export const STEP_HEIGHT = 0.3;

export interface CollisionWorld {
  /** Interior bounds the player cylinder must stay inside. */
  readonly bounds: Aabb;
  readonly solids: readonly Aabb[];
}

/**
 * Moves a vertical cylinder (feet at position) by delta, sliding along
 * solids, stepping up ledges <= STEP_HEIGHT, never leaving bounds. SPEC PHYS-001..PHYS-006.
 */
export function moveAndSlide(world: CollisionWorld, position: Vec3, delta: Vec3): { readonly position: Vec3; readonly grounded: boolean } {
  return notImplemented('HB-042', 'moveAndSlide');
}
