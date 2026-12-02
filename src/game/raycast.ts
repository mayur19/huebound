import type { Vec3 } from '../math/vec3.js';
import type { Mesh } from '../mesh/mesh.js';
import { notImplemented } from '../util/errors.js';

export interface Ray {
  readonly origin: Vec3;
  /** Unit direction. */
  readonly direction: Vec3;
}

export interface RayHit {
  readonly t: number;
  readonly triangle: number;
}

/** Two-sided Moller-Trumbore against every triangle; nearest hit with t in (1e-6, maxDist]. SPEC TAG-001. */
export function raycastMesh(ray: Ray, mesh: Mesh, maxDist: number): RayHit | null {
  return notImplemented('HB-044', 'raycastMesh');
}
