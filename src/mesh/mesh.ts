import type { Mat4 } from '../math/mat4.js';
import { transformPoint } from '../math/mat4.js';
import type { Rgb } from '../render/framebuffer.js';

/**
 * Indexed triangle mesh. Triangles are counter-clockwise when viewed from
 * their front side. Meshes are treated as immutable values: every helper
 * returns a new mesh.
 */
export interface Mesh {
  /** xyz per vertex. */
  readonly positions: Float32Array;
  /** 3 indices per triangle. */
  readonly indices: Uint32Array;
  /** rgb (0-255) per triangle. */
  readonly faceColors: Uint8Array;
  /** uv per vertex in [0, 1]; v = 0 is the top row of a texture. */
  readonly uvs: Float32Array;
}

export function vertexCount(m: Mesh): number {
  return m.positions.length / 3;
}

export function triangleCount(m: Mesh): number {
  return m.indices.length / 3;
}

export function validateMesh(m: Mesh): void {
  const vc = vertexCount(m);
  if (!Number.isInteger(vc)) throw new RangeError('mesh: positions length not divisible by 3');
  if (m.indices.length % 3 !== 0) throw new RangeError('mesh: indices length not divisible by 3');
  if (m.faceColors.length !== triangleCount(m) * 3) throw new RangeError('mesh: faceColors length mismatch');
  if (m.uvs.length !== vc * 2) throw new RangeError('mesh: uvs length mismatch');
  for (const i of m.indices) {
    if (i >= vc) throw new RangeError(`mesh: index ${i} out of range (${vc} vertices)`);
  }
}

export function transformMesh(m: Mesh, matrix: Mat4): Mesh {
  const positions = new Float32Array(m.positions.length);
  for (let i = 0; i < m.positions.length; i += 3) {
    const p = transformPoint(matrix, [m.positions[i]!, m.positions[i + 1]!, m.positions[i + 2]!]);
    positions[i] = p[0];
    positions[i + 1] = p[1];
    positions[i + 2] = p[2];
  }
  return { ...m, positions };
}

export function recolorMesh(m: Mesh, rgb: Rgb): Mesh {
  const faceColors = new Uint8Array(m.faceColors.length);
  for (let i = 0; i < faceColors.length; i += 3) {
    faceColors[i] = rgb[0];
    faceColors[i + 1] = rgb[1];
    faceColors[i + 2] = rgb[2];
  }
  return { ...m, faceColors };
}

export function mergeMeshes(meshes: readonly Mesh[]): Mesh {
  const totalV = meshes.reduce((s, m) => s + vertexCount(m), 0);
  const totalI = meshes.reduce((s, m) => s + m.indices.length, 0);
  const positions = new Float32Array(totalV * 3);
  const uvs = new Float32Array(totalV * 2);
  const indices = new Uint32Array(totalI);
  const faceColors = new Uint8Array((totalI / 3) * 3);
  let vOff = 0;
  let iOff = 0;
  for (const m of meshes) {
    positions.set(m.positions, vOff * 3);
    uvs.set(m.uvs, vOff * 2);
    for (let k = 0; k < m.indices.length; k++) indices[iOff + k] = m.indices[k]! + vOff;
    faceColors.set(m.faceColors, iOff);
    vOff += vertexCount(m);
    iOff += m.indices.length;
  }
  return { positions, indices, faceColors, uvs };
}

/** Axis-aligned bounding box of all vertices. */
export function meshBounds(m: Mesh): { min: [number, number, number]; max: [number, number, number] } {
  if (m.positions.length === 0) throw new RangeError('meshBounds: empty mesh');
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = m.positions[i + k]!;
      if (v < min[k]!) min[k] = v;
      if (v > max[k]!) max[k] = v;
    }
  }
  return { min, max };
}
