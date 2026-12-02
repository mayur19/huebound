import type { Mat4 } from '../math/mat4.js';
import { multiply } from '../math/mat4.js';
import type { Vec3 } from '../math/vec3.js';
import { cross, normalize } from '../math/vec3.js';
import type { Mesh } from '../mesh/mesh.js';
import type { CameraMatrices } from './camera.js';
import type { Framebuffer, Rgb } from './framebuffer.js';
import type { Lighting } from './lighting.js';
import { DEFAULT_LIGHTING, lambert, shade } from './lighting.js';
import type { ScreenVertex } from './raster.js';
import { rasterizeTriangle, signedArea2 } from './raster.js';

export interface DrawOptions {
  readonly cullBackFaces?: boolean;
  readonly lighting?: Lighting;
  /** When false, face colors are written unlit (used by ID / mask passes). */
  readonly lit?: boolean;
}

export interface DrawStats {
  readonly trianglesIn: number;
  readonly culled: number;
  /** Triangles rejected because a vertex crossed the near plane (v0 has no clipping; see HB-003). */
  readonly nearRejected: number;
  readonly drawn: number;
  readonly pixelsWritten: number;
}

interface Transformed {
  readonly world: Float64Array;
  readonly clip: Float64Array;
}

function transformVertices(mesh: Mesh, model: Mat4, viewProj: Mat4): Transformed {
  const n = mesh.positions.length / 3;
  const world = new Float64Array(n * 3);
  const clip = new Float64Array(n * 4);
  const mvp = multiply(viewProj, model);
  const p = mesh.positions;
  for (let i = 0; i < n; i++) {
    const x = p[i * 3]!, y = p[i * 3 + 1]!, z = p[i * 3 + 2]!;
    world[i * 3] = model[0]! * x + model[4]! * y + model[8]! * z + model[12]!;
    world[i * 3 + 1] = model[1]! * x + model[5]! * y + model[9]! * z + model[13]!;
    world[i * 3 + 2] = model[2]! * x + model[6]! * y + model[10]! * z + model[14]!;
    for (let r = 0; r < 4; r++) {
      clip[i * 4 + r] = mvp[r]! * x + mvp[4 + r]! * y + mvp[8 + r]! * z + mvp[12 + r]!;
    }
  }
  return { world, clip };
}

function toScreen(clip: Float64Array, i: number, fb: Framebuffer): ScreenVertex {
  const w = clip[i * 4 + 3]!;
  const nx = clip[i * 4]! / w;
  const ny = clip[i * 4 + 1]! / w;
  const nz = clip[i * 4 + 2]! / w;
  return { x: (nx + 1) * 0.5 * fb.width, y: (1 - ny) * 0.5 * fb.height, z: nz * 0.5 + 0.5 };
}

function behindNear(clip: Float64Array, i: number): boolean {
  const w = clip[i * 4 + 3]!;
  return w <= 0 || clip[i * 4 + 2]! < -w;
}

function faceNormal(world: Float64Array, a: number, b: number, c: number): Vec3 {
  const ax = world[a * 3]!, ay = world[a * 3 + 1]!, az = world[a * 3 + 2]!;
  const e1: Vec3 = [world[b * 3]! - ax, world[b * 3 + 1]! - ay, world[b * 3 + 2]! - az];
  const e2: Vec3 = [world[c * 3]! - ax, world[c * 3 + 1]! - ay, world[c * 3 + 2]! - az];
  return normalize(cross(e1, e2));
}

/**
 * Draws a flat-shaded mesh: model -> world -> clip -> NDC -> screen,
 * back-face culling (front = CCW in NDC), z-buffered rasterization.
 */
export function drawMesh(fb: Framebuffer, mesh: Mesh, model: Mat4, cam: CameraMatrices, opts: DrawOptions = {}): DrawStats {
  const cull = opts.cullBackFaces ?? true;
  const light = opts.lighting ?? DEFAULT_LIGHTING;
  const lit = opts.lit ?? true;
  const { world, clip } = transformVertices(mesh, model, cam.viewProj);
  const idx = mesh.indices;
  let culled = 0, nearRejected = 0, drawn = 0, pixelsWritten = 0;
  for (let t = 0; t < idx.length / 3; t++) {
    const a = idx[t * 3]!, b = idx[t * 3 + 1]!, c = idx[t * 3 + 2]!;
    if (behindNear(clip, a) || behindNear(clip, b) || behindNear(clip, c)) {
      nearRejected++;
      continue;
    }
    const s0 = toScreen(clip, a, fb), s1 = toScreen(clip, b, fb), s2 = toScreen(clip, c, fb);
    if (cull && signedArea2(s0, s1, s2) >= 0) {
      culled++;
      continue;
    }
    const base: Rgb = [mesh.faceColors[t * 3]!, mesh.faceColors[t * 3 + 1]!, mesh.faceColors[t * 3 + 2]!];
    const rgb = lit ? shade(base, lambert(faceNormal(world, a, b, c), light)) : base;
    pixelsWritten += rasterizeTriangle(fb, s0, s1, s2, rgb);
    drawn++;
  }
  return { trianglesIn: idx.length / 3, culled, nearRejected, drawn, pixelsWritten };
}
