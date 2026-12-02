import type { BrushStroke, PaintTarget, PaintView } from './types.js';
import type { Texture } from '../render/texture.js';
import { notImplemented } from '../util/errors.js';

/**
 * Projects a screen-space stroke onto the mesh texture (texel-space
 * algorithm, SPEC PAINT-001..PAINT-006): a texel is painted when its centre
 * maps to a front-facing surface point that is visible from the view and
 * whose projection lies within radiusPx of the stroke polyline. Seams are
 * handled because every texel is tested independently. Returns a new texture.
 */
export function paintStroke(target: PaintTarget, view: PaintView, stroke: BrushStroke): Texture {
  return notImplemented('HB-016', 'paintStroke');
}

/** For texel (x, y): the triangle and barycentrics covering its centre in UV space, or null. SPEC PAINT-002. */
export function texelSurfacePoint(target: PaintTarget, x: number, y: number): { readonly triangle: number; readonly bary: readonly [number, number, number] } | null {
  return notImplemented('HB-016', 'texelSurfacePoint');
}
