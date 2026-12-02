/**
 * Production renderer entry points. The target design (SPEC SCALE-001..)
 * is a tiled, binned rasteriser spread over Web Workers sharing one
 * SharedArrayBuffer framebuffer, matching the reference rasteriser byte for
 * byte. What exists today is an interim single-threaded path that reuses the
 * floating-point v0 rasteriser. It is NOT conformant: it does not snap to
 * the subpixel grid, keeps float depth and has no blending, so several
 * reference-image cases fail on purpose until HB-201..HB-212 land.
 */
import { createFramebuffer, type Framebuffer } from '../render/framebuffer.js';
import { rasterizeTriangle } from '../render/raster.js';
import { notImplemented } from '../util/errors.js';
import type { Camera } from '../render/camera.js';
import type { Frame } from './frame.js';
import { DEPTH_MAX } from './frame.js';
import type { ScreenTriangle } from './ref-raster.js';
import type { GeneratedScene } from '../gen/scene-gen.js';

export interface RenderOptions {
  /** Worker count, 1..16. The output MUST NOT depend on it (DET-003). */
  readonly workers?: number;
  /** Tile edge in pixels; a power of two between 8 and 128 (SCALE-003). */
  readonly tileSize?: number;
}

export interface RenderStats {
  readonly trianglesIn: number;
  readonly trianglesBinned: number;
  readonly pixelsWritten: number;
}

function toFramebuffer(frame: Frame): Framebuffer {
  const fb = createFramebuffer(frame.width, frame.height);
  fb.color.set(frame.color);
  for (let i = 0; i < frame.depth.length; i++) fb.depth[i] = frame.depth[i]! / DEPTH_MAX;
  return fb;
}

/**
 * Draws screen-space triangles into `frame` in submission order.
 * Interim: single-threaded, float coverage, opaque only.
 */
export function renderScreenTriangles(frame: Frame, tris: readonly ScreenTriangle[], opts: RenderOptions = {}): RenderStats {
  const workers = opts.workers ?? 1;
  if (workers !== 1) return notImplemented('HB-206', 'multithreaded screen-space rendering');
  const fb = toFramebuffer(frame);
  let pixels = 0;
  for (const t of tris) {
    if (t.blend !== 'opaque') return notImplemented('HB-204', 'blended triangles in the production renderer');
    pixels += rasterizeTriangle(fb, t.v[0], t.v[1], t.v[2], [t.rgba[0], t.rgba[1], t.rgba[2]]);
  }
  frame.color.set(fb.color);
  for (let i = 0; i < frame.depth.length; i++) frame.depth[i] = Math.round(fb.depth[i]! * DEPTH_MAX);
  return { trianglesIn: tris.length, trianglesBinned: tris.length, pixelsWritten: pixels };
}

/**
 * Renders one view of a full generated scene (room + 64 characters) through
 * the complete pipeline: BVH traversal, frustum and occlusion culling,
 * clipping, skinning, perspective-correct paint textures, binning and tiled
 * rasterisation across workers. SPEC SCALE-001..SCALE-010.
 */
export function renderView(scene: GeneratedScene, camera: Camera, width: number, height: number, opts: RenderOptions = {}): Frame {
  return notImplemented('HB-210', 'full-scene tiled rendering');
}
