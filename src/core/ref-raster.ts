/**
 * Reference rasteriser. Deliberately simple and slow: one triangle at a time,
 * one pixel at a time, exact integer arithmetic (BigInt where a product can
 * exceed 2^53). It defines what every pixel of a screen-space render MUST be.
 * The production renderer (tiled, multithreaded) must match it byte for byte.
 *
 * Rules implemented here are normative: SPEC FX-001..FX-010.
 */
import type { Frame, Rgba8 } from './frame.js';
import { DEPTH_MAX } from './frame.js';

export const SUBPIXEL_BITS = 8;
export const SUBPIXEL_SCALE = 1 << SUBPIXEL_BITS;
/** Snapped coordinates beyond this many pixels from the origin are rejected until clipping lands (FX-003). */
export const GUARD_BAND_PX = 8192;

export type BlendMode = 'opaque' | 'over';

export interface ScreenVertexZ {
  /** Pixels, x right. */
  readonly x: number;
  /** Pixels, y down. */
  readonly y: number;
  /** Depth in [0, 1], 0 nearest. */
  readonly z: number;
}

export interface ScreenTriangle {
  readonly v: readonly [ScreenVertexZ, ScreenVertexZ, ScreenVertexZ];
  readonly rgba: Rgba8;
  readonly blend: BlendMode;
}

export interface SnappedVertex {
  readonly X: number;
  readonly Y: number;
  readonly Z: number;
}

/** FX-001: x, y to 1/256 pixel with Math.round. FX-002: z clamped to [0,1] and quantised to 24 bits. */
export function snapVertex(v: ScreenVertexZ): SnappedVertex {
  const z = Math.min(1, Math.max(0, v.z));
  return { X: Math.round(v.x * SUBPIXEL_SCALE), Y: Math.round(v.y * SUBPIXEL_SCALE), Z: Math.round(z * DEPTH_MAX) };
}

/** Edge function in snapped units. Exact: operands are below 2^22, products below 2^44. */
export function edgeFn(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

/** FX-005: for a triangle with positive area, an edge a->b is top-left when it is horizontal going right or goes up. */
export function isTopLeftEdge(ax: number, ay: number, bx: number, by: number): boolean {
  const dy = by - ay;
  return (dy === 0 && bx - ax > 0) || dy < 0;
}

/** FX-008: integer "over" with round-half-up: floor((s*a + d*(255-a) + 127) / 255). */
export function blendChannel(src: number, dst: number, alpha: number): number {
  return Math.floor((src * alpha + dst * (255 - alpha) + 127) / 255);
}

/** Returns the number of pixels that passed the depth test and were written. */
export function refRasterize(frame: Frame, tri: ScreenTriangle): number {
  let a = snapVertex(tri.v[0]);
  let b = snapVertex(tri.v[1]);
  let c = snapVertex(tri.v[2]);
  const limit = GUARD_BAND_PX * SUBPIXEL_SCALE;
  for (const s of [a, b, c]) {
    if (!Number.isFinite(s.X) || !Number.isFinite(s.Y) || Math.abs(s.X) > limit || Math.abs(s.Y) > limit) return 0;
  }
  let area = edgeFn(a.X, a.Y, b.X, b.Y, c.X, c.Y);
  if (area === 0) return 0;
  if (area < 0) {
    const t = b;
    b = c;
    c = t;
    area = -area;
  }
  const minX = Math.max(0, Math.floor(Math.min(a.X, b.X, c.X) / SUBPIXEL_SCALE));
  const maxX = Math.min(frame.width - 1, Math.floor(Math.max(a.X, b.X, c.X) / SUBPIXEL_SCALE));
  const minY = Math.max(0, Math.floor(Math.min(a.Y, b.Y, c.Y) / SUBPIXEL_SCALE));
  const maxY = Math.min(frame.height - 1, Math.floor(Math.max(a.Y, b.Y, c.Y) / SUBPIXEL_SCALE));
  const tlA = isTopLeftEdge(b.X, b.Y, c.X, c.Y);
  const tlB = isTopLeftEdge(c.X, c.Y, a.X, a.Y);
  const tlC = isTopLeftEdge(a.X, a.Y, b.X, b.Y);
  const bigArea = BigInt(area);
  const za = BigInt(a.Z), zb = BigInt(b.Z), zc = BigInt(c.Z);
  const half = SUBPIXEL_SCALE / 2;
  let written = 0;
  for (let y = minY; y <= maxY; y++) {
    const py = y * SUBPIXEL_SCALE + half;
    for (let x = minX; x <= maxX; x++) {
      const px = x * SUBPIXEL_SCALE + half;
      const wa = edgeFn(b.X, b.Y, c.X, c.Y, px, py);
      const wb = edgeFn(c.X, c.Y, a.X, a.Y, px, py);
      const wc = edgeFn(a.X, a.Y, b.X, b.Y, px, py);
      if (wa < 0 || wb < 0 || wc < 0) continue;
      if ((wa === 0 && !tlA) || (wb === 0 && !tlB) || (wc === 0 && !tlC)) continue;
      // FX-006: exact perspective-free depth, floor of the weighted mean.
      const z = Number((BigInt(wa) * za + BigInt(wb) * zb + BigInt(wc) * zc) / bigArea);
      const di = y * frame.width + x;
      if (!(z < frame.depth[di]!)) continue; // FX-007: strict less-than
      const ci = di * 4;
      if (tri.blend === 'opaque') {
        frame.depth[di] = z;
        frame.color[ci] = tri.rgba[0];
        frame.color[ci + 1] = tri.rgba[1];
        frame.color[ci + 2] = tri.rgba[2];
        frame.color[ci + 3] = tri.rgba[3];
      } else {
        const al = tri.rgba[3];
        frame.color[ci] = blendChannel(tri.rgba[0], frame.color[ci]!, al);
        frame.color[ci + 1] = blendChannel(tri.rgba[1], frame.color[ci + 1]!, al);
        frame.color[ci + 2] = blendChannel(tri.rgba[2], frame.color[ci + 2]!, al);
        frame.color[ci + 3] = blendChannel(255, frame.color[ci + 3]!, al);
      }
      written++;
    }
  }
  return written;
}

/** FX-009: triangles are applied strictly in submission order. */
export function refRender(frame: Frame, tris: readonly ScreenTriangle[]): number {
  let n = 0;
  for (const t of tris) n += refRasterize(frame, t);
  return n;
}
