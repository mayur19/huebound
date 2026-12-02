import type { Rgb } from '../render/framebuffer.js';
import type { Mesh } from './mesh.js';

interface Builder {
  readonly positions: number[];
  readonly uvs: number[];
  readonly indices: number[];
}

function fill(rgb: Rgb, triangles: number): Uint8Array {
  const out = new Uint8Array(triangles * 3);
  for (let i = 0; i < out.length; i += 3) {
    out[i] = rgb[0];
    out[i + 1] = rgb[1];
    out[i + 2] = rgb[2];
  }
  return out;
}

function finish(b: Builder, rgb: Rgb): Mesh {
  return {
    positions: Float32Array.from(b.positions),
    uvs: Float32Array.from(b.uvs),
    indices: Uint32Array.from(b.indices),
    faceColors: fill(rgb, b.indices.length / 3),
  };
}

type V3 = readonly [number, number, number];

/** Adds a quad (a, b, c, d) in counter-clockwise order as two triangles. */
function quad(b: Builder, a: V3, bb: V3, c: V3, d: V3): void {
  const base = b.positions.length / 3;
  b.positions.push(...a, ...bb, ...c, ...d);
  b.uvs.push(0, 1, 1, 1, 1, 0, 0, 0);
  b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/**
 * Axis-aligned box centred at the origin. `inward` flips the winding so the
 * faces are visible from inside (used for room shells).
 */
export function createBox(size: V3, rgb: Rgb, inward = false): Mesh {
  const [sx, sy, sz] = size;
  if (!(sx > 0 && sy > 0 && sz > 0)) throw new RangeError('createBox: size must be positive');
  const x = sx / 2, y = sy / 2, z = sz / 2;
  const b: Builder = { positions: [], uvs: [], indices: [] };
  quad(b, [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]); // +Z
  quad(b, [x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]); // -Z
  quad(b, [x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]); // +X
  quad(b, [-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]); // -X
  quad(b, [-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]); // +Y
  quad(b, [-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]); // -Y
  return finish(inward ? flip(b) : b, rgb);
}

function flip(b: Builder): Builder {
  const indices: number[] = [];
  for (let i = 0; i < b.indices.length; i += 3) indices.push(b.indices[i]!, b.indices[i + 2]!, b.indices[i + 1]!);
  return { ...b, indices };
}

/** Upright cylinder along Y, centred at the origin, with capped ends. */
export function createCylinder(radius: number, height: number, segments: number, rgb: Rgb): Mesh {
  if (!(radius > 0 && height > 0)) throw new RangeError('createCylinder: radius and height must be positive');
  if (!Number.isInteger(segments) || segments < 3 || segments > 256) {
    throw new RangeError('createCylinder: segments must be an integer in [3, 256]');
  }
  const b: Builder = { positions: [], uvs: [], indices: [] };
  const h = height / 2;
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const p0: V3 = [radius * Math.sin(a0), -h, radius * Math.cos(a0)];
    const p1: V3 = [radius * Math.sin(a1), -h, radius * Math.cos(a1)];
    quad(b, p0, p1, [p1[0], h, p1[2]], [p0[0], h, p0[2]]);
    addTri(b, [0, h, 0], [p0[0], h, p0[2]], [p1[0], h, p1[2]]);
    addTri(b, [0, -h, 0], p1, p0);
  }
  return finish(b, rgb);
}

function addTri(b: Builder, a: V3, bb: V3, c: V3): void {
  const base = b.positions.length / 3;
  b.positions.push(...a, ...bb, ...c);
  b.uvs.push(0.5, 0.5, 0, 0, 1, 0);
  b.indices.push(base, base + 1, base + 2);
}

/** Single quad in the XY plane facing +Z, spanning [-w/2, w/2] x [-h/2, h/2], UV (0,0) at top-left. */
export function createQuad(width: number, height: number, rgb: Rgb): Mesh {
  if (!(width > 0 && height > 0)) throw new RangeError('createQuad: size must be positive');
  const x = width / 2, y = height / 2;
  return {
    positions: Float32Array.from([-x, -y, 0, x, -y, 0, x, y, 0, -x, y, 0]),
    uvs: Float32Array.from([0, 1, 1, 1, 1, 0, 0, 0]),
    indices: Uint32Array.from([0, 1, 2, 0, 2, 3]),
    faceColors: fill(rgb, 2),
  };
}
