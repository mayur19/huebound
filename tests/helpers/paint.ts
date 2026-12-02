import { identity } from '../../src/math/mat4.js';
import type { Mesh } from '../../src/mesh/mesh.js';
import { createQuad } from '../../src/mesh/primitives.js';
import type { PaintTarget, PaintView } from '../../src/paint/types.js';
import type { Texture } from '../../src/render/texture.js';
import { textureFromFn } from '../../src/render/texture.js';
import { camAt } from './scene.js';

export const WHITE_TEX = (size = 64): Texture => textureFromFn(size, size, () => [255, 255, 255, 255]);

/** 2x2 quad facing +Z filling a 64x64 view exactly (90 deg fov at distance 1). */
export function quadTarget(size = 64): PaintTarget {
  return { mesh: createQuad(2, 2, [255, 255, 255]), model: identity(), texture: WHITE_TEX(size) };
}

export const FRONT_VIEW: PaintView = { camera: camAt([0, 0, 1], [0, 0, 0]), width: 64, height: 64 };

/**
 * Two quads side by side forming a 2x1 strip facing +Z, split into two UV
 * islands: left quad uses u in [0, 0.5) of the left half, right quad maps to
 * the right half of the texture but MIRRORED, so the shared 3D edge is a seam.
 */
export function seamStrip(): Mesh {
  return {
    positions: Float32Array.from([
      -1, -0.5, 0, 0, -0.5, 0, 0, 0.5, 0, -1, 0.5, 0,
      0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0,
    ]),
    uvs: Float32Array.from([
      0, 1, 0.5, 1, 0.5, 0, 0, 0,
      1, 1, 0.5, 1, 0.5, 0, 1, 0,
    ]),
    indices: Uint32Array.from([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]),
    faceColors: new Uint8Array(12).fill(255),
  };
}

export function countColor(t: Texture, rgb: readonly [number, number, number]): number {
  let n = 0;
  for (let i = 0; i < t.data.length; i += 4) if (t.data[i] === rgb[0] && t.data[i + 1] === rgb[1] && t.data[i + 2] === rgb[2]) n++;
  return n;
}
