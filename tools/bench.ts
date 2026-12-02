import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { judgeTick } from '../src/camo/judge.js';
import { generateScene, FULL_SCENE_PLAYERS, FULL_SCENE_TRIANGLES, type GeneratedScene } from '../src/gen/scene-gen.js';
import { compose, rotationY, translation, identity } from '../src/math/mat4.js';
import { cameraMatrices, type Camera } from '../src/render/camera.js';
import { clearFramebuffer, createFramebuffer } from '../src/render/framebuffer.js';
import { drawMesh } from '../src/render/pipeline.js';
import { renderView } from '../src/core/renderer.js';
import { createMatchRunner, FRAME_REPLAY_FORMAT, FRAME_REPLAY_VERSION } from '../src/replay/frame-replay.js';
import { REPO_ROOT } from '../tests/helpers/paths.js';

/**
 * Benchmark harness (SPEC PERF-010..PERF-016). Measures what exists and
 * reports each scenario against bench/budgets.json. Scenarios whose code is
 * still a stub report "pending" with the task that unblocks them.
 *
 *   node dist/tools/bench.js [--quick] [--json] [--frames N]
 */
interface Budget {
  readonly description: string;
  readonly metric: string;
  readonly budgetMs: number;
}

type Outcome =
  | { readonly id: string; readonly status: 'measured'; readonly ms: number; readonly budgetMs: number; readonly pass: boolean; readonly note: string }
  | { readonly id: string; readonly status: 'pending'; readonly budgetMs: number; readonly note: string };

function arg(name: string, fallback: number): number {
  const i = process.argv.indexOf(name);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
}

function p95(xs: readonly number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)]!;
}

function pending(id: string, budgetMs: number, e: unknown): Outcome {
  return { id, status: 'pending', budgetMs, note: e instanceof Error ? e.message : String(e) };
}

function spectator(scene: GeneratedScene, k: number): Camera {
  const a = k * 0.05;
  const r = scene.size[0] * 0.45;
  return { eye: [Math.cos(a) * r, 3.5, Math.sin(a) * r], target: [0, 1, 0], up: [0, 1, 0], fovYRad: Math.PI / 3, near: 0.1, far: 100 };
}

/** Interim: the v0 single-threaded float pipeline. The budget assumes the tiled renderer on 4 workers. */
function frameTimes(scene: GeneratedScene, width: number, height: number, frames: number): number[] {
  const fb = createFramebuffer(width, height);
  const models = scene.characters.map((c) => compose(translation(c.position), rotationY(c.yaw)));
  const times: number[] = [];
  for (let k = 0; k < frames; k++) {
    const cam = cameraMatrices(spectator(scene, k), width / height);
    const t0 = performance.now();
    clearFramebuffer(fb, [20, 20, 28, 255]);
    drawMesh(fb, scene.environment, identity(), cam, { cullBackFaces: true });
    for (const m of models) drawMesh(fb, scene.character, m, cam, { cullBackFaces: true });
    times.push(performance.now() - t0);
  }
  return times;
}

function main(): void {
  const quick = process.argv.includes('--quick');
  const json = process.argv.includes('--json');
  const budgets = (JSON.parse(readFileSync(join(REPO_ROOT, 'bench', 'budgets.json'), 'utf8')) as { scenarios: Record<string, Budget> }).scenarios;
  const width = quick ? 640 : 1280, height = quick ? 360 : 720;
  const triangles = quick ? 100_000 : FULL_SCENE_TRIANGLES;
  const frames = arg('--frames', quick ? 5 : 10);
  const out: Outcome[] = [];

  const t0 = performance.now();
  const scene = generateScene({ seed: 1, triangles, players: FULL_SCENE_PLAYERS });
  const genMs = performance.now() - t0;
  const b4 = budgets['R04-scene-build']!.budgetMs;
  out.push({ id: 'R04-scene-build', status: 'measured', ms: genMs, budgetMs: b4, pass: false, note: 'generation only; BVH and binning not built yet (HB-207, HB-213), so the scenario cannot pass' });

  const b1 = budgets['R01-full-frame']!.budgetMs;
  try {
    // Only the conformant pipeline is eligible: exact fixed-point raster, clipping,
    // painted perspective-correct textures, lighting, 4 workers (PERF-011).
    renderView(scene, spectator(scene, 0), width, height, { workers: 4 });
  } catch (e) {
    const ms = p95(frameTimes(scene, width, height, frames));
    const why = e instanceof Error ? e.message : String(e);
    out.push({ id: 'R01-full-frame', status: 'measured', ms, budgetMs: b1, pass: false, note: `NOT ELIGIBLE (${why}); measured the interim v0 pipeline instead: flat colours, no textures, no clipping, single thread, ${triangles.toLocaleString('en-US')} triangles, ${width}x${height}, ${frames} frames` });
  }

  try {
    judgeTick({ scene, seekers: [spectator(scene, 0)], hiders: [1], paint: [] });
  } catch (e) {
    out.push(pending('R02-judge-tick', budgets['R02-judge-tick']!.budgetMs, e));
  }
  const header = {
    format: FRAME_REPLAY_FORMAT, version: FRAME_REPLAY_VERSION, sceneSeed: 1, triangles, matchSeed: 1,
    players: 64, seekers: 16, ticks: 1800, width, height, checkpointEvery: 30,
  } as const;
  for (const id of ['R03-replay-minute', 'R05-replay-corpus']) {
    try {
      createMatchRunner(header);
    } catch (e) {
      out.push(pending(id, budgets[id]!.budgetMs, e));
    }
  }
  if (json) {
    process.stdout.write(JSON.stringify(out, null, 2) + '\n');
    return;
  }
  for (const o of out) {
    const line = o.status === 'measured'
      ? `${o.pass ? 'PASS' : 'FAIL'} ${o.id}: ${o.ms.toFixed(1)} ms (budget ${o.budgetMs} ms) - ${o.note}`
      : `PEND ${o.id}: budget ${o.budgetMs} ms - ${o.note}`;
    process.stdout.write(line + '\n');
  }
  process.stdout.write(`\n${out.filter((o) => o.status === 'measured' && o.pass).length} / ${out.length} budgets met\n`);
}

try {
  main();
} catch (e) {
  process.stderr.write(`bench failed: ${e instanceof Error ? e.message : String(e)}\n`);
  process.exitCode = 1;
}
