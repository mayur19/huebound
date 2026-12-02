import type { Framebuffer, Rgb } from './framebuffer.js';

/** A vertex already in screen space: x right, y down, z = depth in [0, 1]. */
export interface ScreenVertex {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

function edge(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

/** Top-left rule for the orientation where signed area (edge(v0,v1,v2)) > 0. */
function isTopLeft(ax: number, ay: number, bx: number, by: number): boolean {
  const dy = by - ay;
  const dx = bx - ax;
  return (dy === 0 && dx > 0) || dy < 0;
}

/** Signed screen-space area x2. Negative = front-facing (CCW in NDC). */
export function signedArea2(v0: ScreenVertex, v1: ScreenVertex, v2: ScreenVertex): number {
  return edge(v0.x, v0.y, v1.x, v1.y, v2.x, v2.y);
}

/**
 * Rasterizes one flat-colored triangle with a less-than depth test.
 * Pixel centers are sampled at (x + 0.5, y + 0.5); shared edges follow the
 * top-left fill rule so adjacent triangles never double-draw or leave gaps.
 * Accepts either winding. Returns the number of pixels written.
 */
export function rasterizeTriangle(fb: Framebuffer, a: ScreenVertex, b: ScreenVertex, c: ScreenVertex, rgb: Rgb): number {
  let v0 = a, v1 = b, v2 = c;
  let area = signedArea2(v0, v1, v2);
  if (area === 0 || !Number.isFinite(area)) return 0;
  if (area < 0) {
    v1 = c;
    v2 = b;
    area = -area;
  }
  const minX = Math.max(0, Math.floor(Math.min(v0.x, v1.x, v2.x)));
  const maxX = Math.min(fb.width - 1, Math.ceil(Math.max(v0.x, v1.x, v2.x)));
  const minY = Math.max(0, Math.floor(Math.min(v0.y, v1.y, v2.y)));
  const maxY = Math.min(fb.height - 1, Math.ceil(Math.max(v0.y, v1.y, v2.y)));
  if (minX > maxX || minY > maxY) return 0;
  const tl0 = isTopLeft(v1.x, v1.y, v2.x, v2.y);
  const tl1 = isTopLeft(v2.x, v2.y, v0.x, v0.y);
  const tl2 = isTopLeft(v0.x, v0.y, v1.x, v1.y);
  const inv = 1 / area;
  let written = 0;
  for (let y = minY; y <= maxY; y++) {
    const py = y + 0.5;
    for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5;
      const w0 = edge(v1.x, v1.y, v2.x, v2.y, px, py);
      const w1 = edge(v2.x, v2.y, v0.x, v0.y, px, py);
      const w2 = edge(v0.x, v0.y, v1.x, v1.y, px, py);
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      if ((w0 === 0 && !tl0) || (w1 === 0 && !tl1) || (w2 === 0 && !tl2)) continue;
      const z = (w0 * v0.z + w1 * v1.z + w2 * v2.z) * inv;
      if (z < 0 || z > 1) continue;
      const di = y * fb.width + x;
      if (!(z < fb.depth[di]!)) continue;
      fb.depth[di] = z;
      const ci = di * 4;
      fb.color[ci] = rgb[0];
      fb.color[ci + 1] = rgb[1];
      fb.color[ci + 2] = rgb[2];
      fb.color[ci + 3] = 255;
      written++;
    }
  }
  return written;
}
