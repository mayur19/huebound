import { notImplemented } from '../util/errors.js';

/**
 * Local SSIM on luma at pixel (x, y) using a 7x7 uniform window clipped to
 * the image, C1 = (0.01*255)^2, C2 = (0.03*255)^2, population variances.
 * Images are RGBA8 of identical size. SPEC CAMO-004.
 */
export function ssimAt(a: Uint8Array | Uint8ClampedArray, b: Uint8Array | Uint8ClampedArray, width: number, height: number, x: number, y: number): number {
  return notImplemented('HB-012', 'ssimAt');
}

/** Mean local SSIM over all pixels where region[p] = 1 (or the whole image when region is omitted). */
export function meanSsim(a: Uint8Array | Uint8ClampedArray, b: Uint8Array | Uint8ClampedArray, width: number, height: number, region?: Uint8Array): number {
  return notImplemented('HB-012', 'meanSsim');
}
