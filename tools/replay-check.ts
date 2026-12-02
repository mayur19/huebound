import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROUND_TICKS } from '../src/gen/match-gen.js';
import { FULL_SCENE_TRIANGLES } from '../src/gen/scene-gen.js';
import {
  createMatchRunner, parseFrameReplay, recordFrameReplay, verifyFrameReplay,
  FRAME_REPLAY_FORMAT, FRAME_REPLAY_VERSION, type FrameReplayHeader, type VerifyResult,
} from '../src/replay/frame-replay.js';
import { REPO_ROOT } from '../tests/helpers/paths.js';

/**
 * Replay corpus check (SPEC FREP-007). For match seeds 1..N it records a
 * replay, then verifies it from scratch in a fresh runner; any differing
 * pixel or score bit fails that match. Golden replays committed under
 * tests/replays/ are verified too. Reports pass/total; never exits non-zero
 * for failing matches.
 *
 *   node dist/tools/replay-check.js [--count 10000] [--json]
 */
function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(name);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}

export function corpusHeader(seed: number): FrameReplayHeader {
  return {
    format: FRAME_REPLAY_FORMAT, version: FRAME_REPLAY_VERSION, sceneSeed: seed, triangles: FULL_SCENE_TRIANGLES,
    matchSeed: seed, players: 64, seekers: 16, ticks: ROUND_TICKS, width: 1280, height: 720, checkpointEvery: 300,
  };
}

function checkSeed(seed: number): VerifyResult {
  const h = corpusHeader(seed);
  try {
    const replay = recordFrameReplay(h);
    return verifyFrameReplay(replay, createMatchRunner(h));
  } catch (e: unknown) {
    return { ok: false, checkpointsChecked: 0, mismatches: [{ kind: 'error', tick: 0, message: e instanceof Error ? e.message : String(e) }] };
  }
}

function main(): void {
  const count = arg('--count', 10_000);
  const json = process.argv.includes('--json');
  let passed = 0;
  let firstFailure: string | null = null;
  for (let seed = 1; seed <= count; seed++) {
    const r = checkSeed(seed);
    if (r.ok) passed++;
    else if (!firstFailure) firstFailure = `seed ${seed}: ${JSON.stringify(r.mismatches[0])}`;
  }
  const goldenDir = join(REPO_ROOT, 'tests', 'replays');
  const golden = existsSync(goldenDir) ? readdirSync(goldenDir).filter((f) => f.endsWith('.jsonl')) : [];
  let goldenPassed = 0;
  for (const file of golden) {
    const parsed = parseFrameReplay(readFileSync(join(goldenDir, file), 'utf8'));
    if (!parsed.ok) continue;
    try {
      if (verifyFrameReplay(parsed.replay, createMatchRunner(parsed.replay.header)).ok) goldenPassed++;
    } catch {
      // counted as a failure
    }
  }
  const summary = { corpus: { passed, total: count }, golden: { passed: goldenPassed, total: golden.length }, firstFailure };
  if (json) {
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
    return;
  }
  if (firstFailure) process.stdout.write(`first failure: ${firstFailure}\n`);
  process.stdout.write(`replay corpus  ${passed} / ${count}\ngolden replays ${goldenPassed} / ${golden.length}\n`);
}

try {
  main();
} catch (e) {
  process.stderr.write(`replay check failed: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
}
