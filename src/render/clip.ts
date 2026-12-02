import type { Vec4 } from '../math/mat4.js';
import { notImplemented } from '../util/errors.js';

/** A clip-space vertex with arbitrary interpolated attributes (uv, colour, normal...). */
export interface ClipVertex {
  readonly pos: Vec4;
  readonly attrs: readonly number[];
}

export type ClipTriangle = readonly [ClipVertex, ClipVertex, ClipVertex];

/**
 * Clips a triangle against the near plane z >= -w (SPEC REN-020..REN-024).
 * Returns 0, 1 or 2 triangles preserving winding. Attributes are linearly
 * interpolated in clip space at the intersection parameter
 * t = d0 / (d0 - d1), with d = z + w.
 */
export function clipTriangleNear(tri: ClipTriangle): readonly ClipTriangle[] {
  return notImplemented('HB-003', 'clipTriangleNear');
}

/**
 * Sutherland-Hodgman clip of a convex polygon against all six frustum planes
 * (-w <= x, y, z <= w), in the order: near, far, left, right, bottom, top.
 */
export function clipPolygonFrustum(poly: readonly ClipVertex[]): readonly ClipVertex[] {
  return notImplemented('HB-003', 'clipPolygonFrustum');
}
