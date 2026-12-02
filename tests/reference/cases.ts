/**
 * Reference-image suite (SPEC RIMG-001..RIMG-008). Every case is a list of
 * screen-space triangles built from code and a seed, so the suite is small
 * in the repo and exact on every machine. Expected images are the output of
 * the reference rasteriser, pinned by hash in expected.json; the tiny cases
 * in tests/unit/ref-raster.test.ts are worked out by hand and keep the
 * reference itself honest.
 */
import type { Rgba8 } from '../../src/core/frame.js';
import type { BlendMode, ScreenTriangle, ScreenVertexZ } from '../../src/core/ref-raster.js';
import { createRng, type Rng } from '../../src/util/rng.js';

export interface ReferenceCase {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly clear: Rgba8;
  readonly triangles: readonly ScreenTriangle[];
}

const BG: Rgba8 = [16, 16, 24, 255];

function tri(a: ScreenVertexZ, b: ScreenVertexZ, c: ScreenVertexZ, rgba: Rgba8, blend: BlendMode = 'opaque'): ScreenTriangle {
  return { v: [a, b, c], rgba, blend };
}

function v(x: number, y: number, z = 0.5): ScreenVertexZ {
  return { x, y, z };
}

function color(rng: Rng, alpha = 255): Rgba8 {
  return [rng.nextInt(256), rng.nextInt(256), rng.nextInt(256), alpha];
}

/** Quad grid split along alternating diagonals; shared edges must neither gap nor overlap. */
function gridCase(id: string, n: number, jitter: number, seed: number, size = 64): ReferenceCase {
  const rng = createRng(seed);
  const pts: ScreenVertexZ[][] = [];
  for (let j = 0; j <= n; j++) {
    const row: ScreenVertexZ[] = [];
    for (let i = 0; i <= n; i++) {
      const edge = i === 0 || j === 0 || i === n || j === n;
      const dx = edge ? 0 : (rng.next() - 0.5) * jitter;
      const dy = edge ? 0 : (rng.next() - 0.5) * jitter;
      row.push(v((i * size) / n + dx, (j * size) / n + dy, 0.2 + 0.6 * rng.next()));
    }
    pts.push(row);
  }
  const tris: ScreenTriangle[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const p00 = pts[j]![i]!, p10 = pts[j]![i + 1]!, p01 = pts[j + 1]![i]!, p11 = pts[j + 1]![i + 1]!;
      if ((i + j) % 2 === 0) {
        tris.push(tri(p00, p10, p11, color(rng)), tri(p00, p11, p01, color(rng)));
      } else {
        tris.push(tri(p00, p10, p01, color(rng)), tri(p10, p11, p01, color(rng)));
      }
    }
  }
  return { id, width: size, height: size, clear: BG, triangles: tris };
}

/** Triangle fan around an off-grid centre. */
function fanCase(id: string, spokes: number, cx: number, cy: number, seed: number): ReferenceCase {
  const rng = createRng(seed);
  const tris: ScreenTriangle[] = [];
  const r = 28;
  for (let k = 0; k < spokes; k++) {
    const a0 = (k / spokes) * Math.PI * 2, a1 = ((k + 1) / spokes) * Math.PI * 2;
    tris.push(tri(v(cx, cy), v(cx + r * Math.cos(a0), cy + r * Math.sin(a0)), v(cx + r * Math.cos(a1), cy + r * Math.sin(a1)), color(rng)));
  }
  return { id, width: 64, height: 64, clear: BG, triangles: tris };
}

/** Rectangle [x0, x1] x [0, h] as two triangles. */
function rectCase(id: string, x0: number, x1: number): ReferenceCase {
  const c: Rgba8 = [250, 40, 40, 255];
  return { id, width: 8, height: 4, clear: BG, triangles: [tri(v(x0, 0), v(x1, 0), v(x0, 4), c), tri(v(x1, 0), v(x1, 4), v(x0, 4), c)] };
}

function sliverCase(id: string, seed: number, count: number): ReferenceCase {
  const rng = createRng(seed);
  const tris: ScreenTriangle[] = [];
  for (let k = 0; k < count; k++) {
    const x = rng.next() * 64, y = rng.next() * 64;
    const ang = rng.next() * Math.PI * 2, len = 10 + rng.next() * 50, w = rng.next() * 0.3;
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    tris.push(tri(v(x, y, rng.next()), v(ex, ey, rng.next()), v(ex - Math.sin(ang) * w, ey + Math.cos(ang) * w, rng.next()), color(rng)));
  }
  return { id, width: 64, height: 64, clear: BG, triangles: tris };
}

function randomCase(id: string, seed: number, count: number, w: number, h: number, blendShare: number): ReferenceCase {
  const rng = createRng(seed);
  const tris: ScreenTriangle[] = [];
  for (let k = 0; k < count; k++) {
    const cx = rng.next() * w, cy = rng.next() * h, s = 4 + rng.next() * 40;
    const p = (): ScreenVertexZ => v(cx + (rng.next() - 0.5) * s, cy + (rng.next() - 0.5) * s, rng.next());
    const blended = rng.next() < blendShare;
    tris.push(tri(p(), p(), p(), color(rng, blended ? 1 + rng.nextInt(254) : 255), blended ? 'over' : 'opaque'));
  }
  return { id, width: w, height: h, clear: BG, triangles: tris };
}

/** Two interpenetrating sloped triangles: the depth crossing line must be exact. */
function intersectCase(id: string, seed: number): ReferenceCase {
  const rng = createRng(seed);
  const z = (): number => rng.next();
  return {
    id,
    width: 64,
    height: 64,
    clear: BG,
    triangles: [
      tri(v(2, 2, z()), v(62, 10, z()), v(10, 62, z()), [230, 60, 60, 255]),
      tri(v(60, 3, z()), v(58, 61, z()), v(4, 30, z()), [60, 200, 90, 255]),
    ],
  };
}

function zFightCase(id: string, first: Rgba8, second: Rgba8): ReferenceCase {
  return {
    id,
    width: 16,
    height: 16,
    clear: BG,
    triangles: [tri(v(0, 0, 0.5), v(16, 0, 0.5), v(0, 16, 0.5), first), tri(v(0, 0, 0.5), v(16, 0, 0.5), v(0, 16, 0.5), second)],
  };
}

function blendStackCase(id: string, layers: number, seed: number): ReferenceCase {
  const rng = createRng(seed);
  const tris: ScreenTriangle[] = [tri(v(0, 0, 0.9), v(32, 0, 0.9), v(0, 32, 0.9), [255, 255, 255, 255])];
  for (let k = 0; k < layers; k++) {
    const o = rng.next() * 6;
    tris.push(tri(v(o, o, 0.8 - k * 0.01), v(32, o, 0.8 - k * 0.01), v(o, 32, 0.8 - k * 0.01), color(rng, 20 + rng.nextInt(200)), 'over'));
  }
  return { id, width: 32, height: 32, clear: BG, triangles: tris };
}

function guardCase(id: string, seed: number): ReferenceCase {
  const rng = createRng(seed);
  const tris: ScreenTriangle[] = [];
  for (let k = 0; k < 8; k++) {
    const far = 1000 + rng.next() * 7000;
    tris.push(tri(v(-far, -far * rng.next(), rng.next()), v(far, -10, rng.next()), v(rng.next() * 64, far, rng.next()), color(rng)));
  }
  return { id, width: 64, height: 64, clear: BG, triangles: tris };
}

function buildCases(): readonly ReferenceCase[] {
  const cases: ReferenceCase[] = [];
  cases.push(rectCase('RIMG-001-rect-aligned', 0.5, 2.5));
  cases.push(rectCase('RIMG-001-rect-snap-down', 0.501, 2.5));
  cases.push(rectCase('RIMG-001-rect-snap-up', 0.503, 2.5));
  cases.push(rectCase('RIMG-001-rect-quarter', 1.25, 6.75));
  cases.push(rectCase('RIMG-001-rect-subpixel', 2.4980469, 2.5019531));
  for (const [n, j] of [[2, 0], [4, 0], [8, 0], [4, 6], [8, 3], [16, 1.5], [16, 2.9], [32, 0.7]] as const) {
    cases.push(gridCase(`RIMG-002-grid-${n}-j${j}`, n, j, 100 + n * 7 + Math.round(j * 10)));
  }
  for (let s = 0; s < 6; s++) {
    cases.push(fanCase(`RIMG-002-fan-${s}`, 5 + s * 7, 31.5 + s * 0.13, 32.25 - s * 0.07, 200 + s));
  }
  for (let s = 0; s < 6; s++) cases.push(sliverCase(`RIMG-003-sliver-${s}`, 300 + s, 40 + s * 30));
  for (let s = 0; s < 8; s++) cases.push(intersectCase(`RIMG-004-intersect-${s}`, 400 + s));
  cases.push(zFightCase('RIMG-004-zfight-red-first', [255, 0, 0, 255], [0, 255, 0, 255]));
  cases.push(zFightCase('RIMG-004-zfight-green-first', [0, 255, 0, 255], [255, 0, 0, 255]));
  for (let s = 0; s < 8; s++) cases.push(blendStackCase(`RIMG-005-blend-stack-${s}`, 1 + s * 3, 500 + s));
  for (let s = 0; s < 4; s++) cases.push(guardCase(`RIMG-006-guard-${s}`, 600 + s));
  for (let s = 0; s < 6; s++) cases.push(randomCase(`RIMG-007-opaque-${s}`, 700 + s, 200 + s * 150, 96, 64, 0));
  for (let s = 0; s < 6; s++) cases.push(randomCase(`RIMG-007-mixed-${s}`, 800 + s, 200 + s * 150, 96, 64, 0.3));
  for (let s = 0; s < 4; s++) cases.push(randomCase(`RIMG-008-stress-${s}`, 900 + s, 2000, 320, 180, s % 2 === 0 ? 0 : 0.2));
  return cases;
}

export const REFERENCE_CASES: readonly ReferenceCase[] = buildCases();
