import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

/** Repository root, resolved from the compiled location dist/tests/helpers/. */
export const REPO_ROOT = resolve(fileURLToPath(new URL('../../..', import.meta.url)));
export const GOLDEN_DIR = join(REPO_ROOT, 'tests', 'golden');
