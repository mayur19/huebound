import type { Mat4 } from '../math/mat4.js';
import type { Vec3 } from '../math/vec3.js';
import type { Aabb } from '../rooms/room.js';
import { notImplemented } from '../util/errors.js';

/** Plane n . p + d = 0 with n pointing into the frustum. */
export interface Plane {
  readonly normal: Vec3;
  readonly d: number;
}

export interface Frustum {
  /** Order: left, right, bottom, top, near, far. */
  readonly planes: readonly Plane[];
}

export type Containment = 'outside' | 'intersect' | 'inside';

export interface BvhItem {
  readonly id: string;
  readonly aabb: Aabb;
}

export interface Bvh {
  readonly root: BvhNode;
  readonly itemCount: number;
}

export type BvhNode =
  | { readonly kind: 'leaf'; readonly aabb: Aabb; readonly items: readonly BvhItem[] }
  | { readonly kind: 'inner'; readonly aabb: Aabb; readonly left: BvhNode; readonly right: BvhNode };

/** Gribb-Hartmann plane extraction from a view-projection matrix. SPEC REN-060. */
export function frustumFromViewProj(viewProj: Mat4): Frustum {
  return notImplemented('HB-009', 'frustumFromViewProj');
}

export function classifyAabb(f: Frustum, box: Aabb): Containment {
  return notImplemented('HB-009', 'classifyAabb');
}

/** Builds a BVH with median split on the longest axis, at most 4 items per leaf. SPEC REN-062. */
export function buildBvh(items: readonly BvhItem[]): Bvh {
  return notImplemented('HB-009', 'buildBvh');
}

/** Ids of items whose AABB is not 'outside' the frustum, sorted ascending. */
export function queryFrustum(bvh: Bvh, f: Frustum): readonly string[] {
  return notImplemented('HB-009', 'queryFrustum');
}

/** Ids of items whose AABB the ray enters within maxDist, sorted by entry distance. */
export function queryRay(bvh: Bvh, origin: Vec3, dir: Vec3, maxDist: number): readonly { readonly id: string; readonly t: number }[] {
  return notImplemented('HB-009', 'queryRay');
}
