import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from '../src/render/png.js';
import { GOLDEN_SCENES } from '../tests/helpers/golden-scenes.js';
import { GOLDEN_DIR } from '../tests/helpers/paths.js';

/** Regenerates tests/golden/*.png. Only run after an intentional rendering change. */
function main(): void {
  mkdirSync(GOLDEN_DIR, { recursive: true });
  for (const scene of GOLDEN_SCENES) {
    const fb = scene.render();
    const file = join(GOLDEN_DIR, `${scene.name}.png`);
    writeFileSync(file, encodePng(fb.width, fb.height, fb.color));
    process.stdout.write(`wrote tests/golden/${scene.name}.png (${fb.width}x${fb.height})\n`);
  }
}

try {
  main();
} catch (e) {
  process.stderr.write(`golden update failed: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
}
