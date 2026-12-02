import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createFrame, firstDifference, frameHash, type Frame, type PixelDifference } from '../../src/core/frame.js';
import { refRender } from '../../src/core/ref-raster.js';
import { renderScreenTriangles } from '../../src/core/renderer.js';
import { REPO_ROOT } from '../helpers/paths.js';
import type { ReferenceCase } from './cases.js';

export const EXPECTED_FILE = join(REPO_ROOT, 'tests', 'reference', 'expected.json');

/** Case id -> frameHash of the reference render. */
export type ExpectedHashes = Readonly<Record<string, string>>;

export function loadExpected(): ExpectedHashes {
  return JSON.parse(readFileSync(EXPECTED_FILE, 'utf8')) as ExpectedHashes;
}

export function renderWithReference(c: ReferenceCase): Frame {
  const f = createFrame(c.width, c.height, c.clear);
  refRender(f, c.triangles);
  return f;
}

export function renderWithProduction(c: ReferenceCase, workers = 1): Frame {
  const f = createFrame(c.width, c.height, c.clear);
  renderScreenTriangles(f, c.triangles, { workers });
  return f;
}

export type CaseOutcome =
  | { readonly id: string; readonly pass: true }
  | { readonly id: string; readonly pass: false; readonly reason: string; readonly pixel?: PixelDifference };

/** Renders a case with the production renderer and compares it with the pinned reference hash. */
export function checkCase(c: ReferenceCase, expected: ExpectedHashes, workers = 1): CaseOutcome {
  const want = expected[c.id];
  if (!want) return { id: c.id, pass: false, reason: 'no expected hash; run npm run reference:update' };
  let actual: Frame;
  try {
    actual = renderWithProduction(c, workers);
  } catch (e: unknown) {
    return { id: c.id, pass: false, reason: e instanceof Error ? e.message : String(e) };
  }
  if (frameHash(actual) === want) return { id: c.id, pass: true };
  const pixel = firstDifference(renderWithReference(c), actual) ?? undefined;
  return pixel
    ? { id: c.id, pass: false, reason: `differs from reference (${pixel.differingPixels} pixels)`, pixel }
    : { id: c.id, pass: false, reason: 'hash differs but pixels match the live reference; expected.json is stale' };
}
