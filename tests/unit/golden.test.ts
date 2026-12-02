import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from '../../src/render/png.js';
import { countDiffPixels, GOLDEN_SCENES, MAX_DIFF_FRACTION } from '../helpers/golden-scenes.js';
import { GOLDEN_DIR } from '../helpers/paths.js';

describe('golden images', () => {
  for (const scene of GOLDEN_SCENES) {
    it(`${scene.name} matches tests/golden/${scene.name}.png`, () => {
      const file = join(GOLDEN_DIR, `${scene.name}.png`);
      assert.ok(existsSync(file), `missing golden ${file}; run npm run golden:update`);
      const golden = decodePng(readFileSync(file));
      const fb = scene.render();
      assert.equal(golden.width, fb.width);
      assert.equal(golden.height, fb.height);
      const diff = countDiffPixels(golden.data, fb.color);
      assert.ok(diff <= fb.width * fb.height * MAX_DIFF_FRACTION, `${diff} pixels differ`);
    });
  }
});
