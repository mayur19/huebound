/**
 * Hand-checked camouflage cases (SPEC CAMO-REF2). Images are flat greys so
 * every expected value follows from the formulas in SPEC 5.1 with pencil and
 * paper: for neutral colours CIEDE2000 reduces to |L1 - L2| / SL with
 * SL = 1 + 0.015 (Lm - 50)^2 / sqrt(20 + (Lm - 50)^2), and L of an sRGB grey
 * comes from the sRGB transfer curve and the CIELAB cube root. The working
 * for each case is in docs/SPEC.md section 5.5.
 */
import { camouflageFromImages, type CamoBreakdown, type CamoImages } from '../../src/camo/metric.js';

export interface CamoReferenceCase {
  readonly id: string;
  readonly images: CamoImages;
  readonly expect: {
    readonly maskPixels: number;
    readonly occluded: boolean;
    readonly color?: number;
    readonly structure?: number;
    readonly edge?: number;
    readonly score?: number;
  };
}

export const CAMO_TOLERANCE = 1e-6;

/** Delta E 2000 between neutral sRGB greys used below (worked in SPEC 5.5). */
export const DE_255_128 = 33.238953705806004;
export const DE_0_128 = 39.9344698252029;
export const DE_64_192 = 49.76449638183563;

const SIZE = 20;

interface Block {
  readonly x0: number;
  readonly y0: number;
  readonly w: number;
  readonly h: number;
}

function grey(n: number, v: number): Uint8Array {
  const a = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) a.set([v, v, v, 255], i * 4);
  return a;
}

/** Background is flat `bg`; inside the block the hider is `left` for the first `split` columns and `right` after. */
function images(bg: number, block: Block, left: number, right = left, split = block.w): CamoImages {
  const n = SIZE * SIZE;
  const background = grey(n, bg);
  const full = grey(n, bg);
  const mask = new Uint8Array(n);
  for (let y = block.y0; y < block.y0 + block.h; y++) {
    for (let x = block.x0; x < block.x0 + block.w; x++) {
      const i = y * SIZE + x;
      const v = x - block.x0 < split ? left : right;
      full.set([v, v, v, 255], i * 4);
      mask[i] = 1;
    }
  }
  return { width: SIZE, height: SIZE, full, background, mask };
}

const B6: Block = { x0: 7, y0: 7, w: 6, h: 6 };

export const CAMO_REFERENCE_CASES: readonly CamoReferenceCase[] = [
  { id: 'CAMO-REF2-01-identical', images: images(128, B6, 128), expect: { maskPixels: 36, occluded: false, color: 1, structure: 1, edge: 1, score: 100 } },
  { id: 'CAMO-REF2-02-occluded-15px', images: images(128, { x0: 7, y0: 7, w: 5, h: 3 }, 255), expect: { maskPixels: 15, occluded: true, color: 1, structure: 1, edge: 1, score: 100 } },
  { id: 'CAMO-REF2-03-occluded-boundary-16px', images: images(128, { x0: 7, y0: 7, w: 4, h: 4 }, 128), expect: { maskPixels: 16, occluded: false, color: 1, edge: 1 } },
  { id: 'CAMO-REF2-04-white-on-128', images: images(128, B6, 255), expect: { maskPixels: 36, occluded: false, color: Math.exp(-DE_255_128 / 10), edge: Math.exp(-DE_255_128 / 10) } },
  { id: 'CAMO-REF2-05-black-on-128', images: images(128, B6, 0), expect: { maskPixels: 36, occluded: false, color: Math.exp(-DE_0_128 / 10), edge: Math.exp(-DE_0_128 / 10) } },
  { id: 'CAMO-REF2-06-64-on-192', images: images(192, B6, 64), expect: { maskPixels: 36, occluded: false, color: Math.exp(-DE_64_192 / 10), edge: Math.exp(-DE_64_192 / 10) } },
  { id: 'CAMO-REF2-07-half-white', images: images(128, B6, 255, 128, 3), expect: { maskPixels: 36, occluded: false, color: Math.exp(-DE_255_128 / 20), edge: Math.exp(-DE_255_128 / 20) } },
  { id: 'CAMO-REF2-08-tall-strip', images: images(128, { x0: 9, y0: 2, w: 2, h: 16 }, 0), expect: { maskPixels: 32, occluded: false, color: Math.exp(-DE_0_128 / 10), edge: Math.exp(-DE_0_128 / 10) } },
];

export type CamoOutcome = { readonly id: string; readonly pass: true } | { readonly id: string; readonly pass: false; readonly reason: string };

function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= CAMO_TOLERANCE;
}

export function checkCamoCase(c: CamoReferenceCase): CamoOutcome {
  let got: CamoBreakdown;
  try {
    got = camouflageFromImages(c.images);
  } catch (e: unknown) {
    return { id: c.id, pass: false, reason: e instanceof Error ? e.message : String(e) };
  }
  const e = c.expect;
  if (got.maskPixels !== e.maskPixels) return { id: c.id, pass: false, reason: `maskPixels ${got.maskPixels} != ${e.maskPixels}` };
  if (got.occluded !== e.occluded) return { id: c.id, pass: false, reason: `occluded ${got.occluded} != ${e.occluded}` };
  for (const k of ['color', 'structure', 'edge', 'score'] as const) {
    const want = e[k];
    if (want !== undefined && !near(got[k], want)) return { id: c.id, pass: false, reason: `${k} ${got[k]} != ${want}` };
  }
  return { id: c.id, pass: true };
}
