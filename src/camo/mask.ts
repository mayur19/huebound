import { notImplemented } from '../util/errors.js';

/**
 * Binary masks are Uint8Array of width*height with values 0 or 1, row-major,
 * row 0 at the top.
 */

/** Disk dilation: output pixel is 1 if any input 1-pixel lies within Euclidean distance <= radius. SPEC CAMO-002. */
export function dilateMask(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  return notImplemented('HB-012', 'dilateMask');
}

/** Border band D = dilate(M, radius) AND NOT M. SPEC CAMO-002. */
export function borderBand(mask: Uint8Array, width: number, height: number, radius: number): Uint8Array {
  return notImplemented('HB-012', 'borderBand');
}

export function countMask(mask: Uint8Array): number {
  let n = 0;
  for (const v of mask) n += v ? 1 : 0;
  return n;
}
