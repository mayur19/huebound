import { writeFileSync } from 'node:fs';
import { frameHash } from '../src/core/frame.js';
import { REFERENCE_CASES } from '../tests/reference/cases.js';
import { EXPECTED_FILE, renderWithReference } from '../tests/reference/render.js';

/**
 * Re-pins tests/reference/expected.json from the reference rasteriser.
 * Only run after an intentional, reviewed change to SPEC section FX.
 */
function main(): void {
  const out: Record<string, string> = {};
  for (const c of REFERENCE_CASES) out[c.id] = frameHash(renderWithReference(c));
  writeFileSync(EXPECTED_FILE, JSON.stringify(out, null, 2) + '\n');
  process.stdout.write(`pinned ${REFERENCE_CASES.length} reference images\n`);
}

try {
  main();
} catch (e) {
  process.stderr.write(`reference update failed: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
}
