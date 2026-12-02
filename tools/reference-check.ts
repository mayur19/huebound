import { REFERENCE_CASES } from '../tests/reference/cases.js';
import { checkCase, loadExpected, type CaseOutcome } from '../tests/reference/render.js';
import { CAMO_REFERENCE_CASES, checkCamoCase } from '../tests/reference/camo-cases.js';

/**
 * Reference suites (SPEC RIMG, CAMO-REF2). Prints pass/total per suite and the
 * first failure reason per case. Never exits non-zero for failing cases:
 * the suites measure progress; `npm test` guards what already works.
 *
 *   node dist/tools/reference-check.js [--json] [--workers N] [--verbose]
 */
function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(name);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}

function main(): void {
  const json = process.argv.includes('--json');
  const verbose = process.argv.includes('--verbose');
  const workers = arg('--workers', 1);
  const expected = loadExpected();
  const images: CaseOutcome[] = REFERENCE_CASES.map((c) => checkCase(c, expected, workers));
  const camo = CAMO_REFERENCE_CASES.map(checkCamoCase);
  const summary = {
    images: { passed: images.filter((r) => r.pass).length, total: images.length },
    camouflage: { passed: camo.filter((r) => r.pass).length, total: camo.length },
  };
  if (json) {
    process.stdout.write(JSON.stringify({ summary, images, camouflage: camo }, null, 2) + '\n');
    return;
  }
  for (const r of [...images, ...camo]) {
    if (r.pass && !verbose) continue;
    const pixel = !r.pass && 'pixel' in r ? (r as { pixel?: { x: number; y: number } }).pixel : undefined;
    const where = pixel ? ` first at (${pixel.x}, ${pixel.y})` : '';
    process.stdout.write(`${r.pass ? 'PASS' : 'FAIL'} ${r.id}${r.pass ? '' : `: ${r.reason}${where}`}\n`);
  }
  process.stdout.write(`\nreference images  ${summary.images.passed} / ${summary.images.total}\n`);
  process.stdout.write(`camouflage cases  ${summary.camouflage.passed} / ${summary.camouflage.total}\n`);
}

try {
  main();
} catch (e) {
  process.stderr.write(`reference check failed: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
}
