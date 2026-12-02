import type { Mesh } from './mesh.js';
import { notImplemented } from '../util/errors.js';

/**
 * Smooth per-vertex normals: area-weighted sum of the face normals of every
 * triangle that references a vertex with exactly the same position (vertices
 * are welded by position), normalised. Zero sums give [0, 1, 0]. SPEC REN-046.
 */
export function computeVertexNormals(mesh: Mesh): Float32Array {
  return notImplemented('HB-007', 'computeVertexNormals');
}
