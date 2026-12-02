import type { Mesh } from '../mesh/mesh.js';
import type { Rgb } from '../render/framebuffer.js';
import type { Texture } from '../render/texture.js';
import type { PaintTarget, StencilPattern } from './types.js';
import { notImplemented } from '../util/errors.js';

/**
 * UV islands: triangles are connected when they share an edge whose two
 * endpoints have identical UVs (compared exactly) on both triangles.
 * Returns an island id per triangle, numbered 0.. in order of first triangle. SPEC PAINT-010.
 */
export function computeUvIslands(mesh: Mesh): Int32Array {
  return notImplemented('HB-017', 'computeUvIslands');
}

/** Fill bucket: paints every texel covered by the island of `triangle` plus a 2-texel gutter. SPEC PAINT-011. */
export function fillIsland(target: PaintTarget, triangle: number, color: Rgb): Texture {
  return notImplemented('HB-017', 'fillIsland');
}

/** Applies a two-colour pattern in texel space to the island of `triangle`. SPEC PAINT-012. */
export function applyStencil(target: PaintTarget, triangle: number, pattern: StencilPattern, colors: readonly [Rgb, Rgb]): Texture {
  return notImplemented('HB-018', 'applyStencil');
}
