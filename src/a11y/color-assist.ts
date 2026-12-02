import type { Rgb } from '../render/framebuffer.js';
import { notImplemented } from '../util/errors.js';

export type CvdType = 'protan' | 'deutan' | 'tritan';

/**
 * Colour-vision-deficiency simulation (published physiologically based
 * matrices, severity 1.0), applied in linear RGB. Matrices are listed in SPEC A11Y-001.
 */
export function simulateCvd(rgb: Rgb, type: CvdType): Rgb {
  return notImplemented('HB-090', 'simulateCvd');
}

/**
 * Seeker colour-assist filter. MUST be a pure per-pixel function of the
 * pixel's own colour (it never knows which pixels belong to hiders) so that
 * it cannot reveal hiders. SPEC A11Y-002..A11Y-004.
 */
export function applyColorAssist(rgba: Uint8ClampedArray, type: CvdType): Uint8ClampedArray {
  return notImplemented('HB-090', 'applyColorAssist');
}
