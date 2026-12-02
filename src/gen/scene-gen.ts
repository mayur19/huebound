/**
 * Seeded generator for full-size arenas: one large room whose walls and
 * floor carry dense relief panels, scattered furniture, and 64 character
 * placements. The triangle count is exact: the environment is filled so that
 * environment + 64 * mannequin triangles equals the requested target.
 * SPEC GEN-001..GEN-006.
 */
import { createMannequin } from '../mesh/mannequin.js';
import type { Mesh } from '../mesh/mesh.js';
import { triangleCount } from '../mesh/mesh.js';
import type { Vec3 } from '../math/vec3.js';
import { createRng, type Rng } from '../util/rng.js';

export const FULL_SCENE_TRIANGLES = 1_000_000;
export const FULL_SCENE_PLAYERS = 64;
export const ARENA_SIZE: Vec3 = [40, 8, 40];
const FURNITURE_COUNT = 120;
const BOX_TRIANGLES = 12;
const RELIEF_AMPLITUDE = 0.03;

export interface SceneParams {
  readonly seed: number;
  /** Total triangles including all characters. */
  readonly triangles: number;
  readonly players: number;
}

export interface CharacterPlacement {
  readonly id: number;
  readonly position: Vec3;
  readonly yaw: number;
  readonly pose: number;
  readonly paintSeed: number;
}

export interface GeneratedScene {
  readonly params: SceneParams;
  readonly size: Vec3;
  /** Static environment, one merged mesh. */
  readonly environment: Mesh;
  /** The shared character mesh; each placement instances it. */
  readonly character: Mesh;
  readonly characters: readonly CharacterPlacement[];
  readonly triangleCount: number;
}

interface Arrays {
  readonly positions: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint32Array;
  readonly faceColors: Uint8Array;
  v: number;
  t: number;
}

function pushVertex(a: Arrays, x: number, y: number, z: number, u: number, w: number): number {
  const i = a.v++;
  a.positions[i * 3] = x;
  a.positions[i * 3 + 1] = y;
  a.positions[i * 3 + 2] = z;
  a.uvs[i * 2] = u;
  a.uvs[i * 2 + 1] = w;
  return i;
}

function pushTriangle(a: Arrays, i0: number, i1: number, i2: number, rgb: readonly [number, number, number]): void {
  const t = a.t++;
  a.indices[t * 3] = i0;
  a.indices[t * 3 + 1] = i1;
  a.indices[t * 3 + 2] = i2;
  a.faceColors[t * 3] = rgb[0];
  a.faceColors[t * 3 + 1] = rgb[1];
  a.faceColors[t * 3 + 2] = rgb[2];
}

function palette(rng: Rng): readonly (readonly [number, number, number])[] {
  return Array.from({ length: 6 }, () => [64 + rng.nextInt(192), 64 + rng.nextInt(192), 64 + rng.nextInt(192)] as const);
}

interface Panel {
  readonly origin: Vec3;
  readonly u: Vec3;
  readonly w: Vec3;
  readonly normal: Vec3;
}

/** A grid panel with exactly `quads` quads (2 triangles each), the last row possibly partial. */
function reliefPanel(a: Arrays, p: Panel, quads: number, rng: Rng): void {
  if (quads <= 0) return;
  const cols = Math.max(1, Math.ceil(Math.sqrt(quads)));
  const rows = Math.ceil(quads / cols);
  const colors = palette(rng);
  const stripe = 1 + rng.nextInt(7);
  const base = a.v;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const fu = c / cols, fw = r / rows;
      const h = (rng.next() - 0.5) * RELIEF_AMPLITUDE;
      pushVertex(
        a,
        p.origin[0] + p.u[0] * fu + p.w[0] * fw + p.normal[0] * h,
        p.origin[1] + p.u[1] * fu + p.w[1] * fw + p.normal[1] * h,
        p.origin[2] + p.u[2] * fu + p.w[2] * fw + p.normal[2] * h,
        fu,
        fw,
      );
    }
  }
  for (let q = 0; q < quads; q++) {
    const r = Math.floor(q / cols), c = q % cols;
    const i00 = base + r * (cols + 1) + c;
    const i10 = i00 + 1, i01 = i00 + cols + 1, i11 = i01 + 1;
    const rgb = colors[Math.floor(c / stripe + r / stripe) % colors.length]!;
    // u x w points away from the panel normal, so wind clockwise in (u, w) to face inward.
    pushTriangle(a, i00, i11, i10, rgb);
    pushTriangle(a, i00, i01, i11, rgb);
  }
}

function box(a: Arrays, centre: Vec3, size: Vec3, rgb: readonly [number, number, number]): void {
  const [cx, cy, cz] = centre;
  const x = size[0] / 2, y = size[1] / 2, z = size[2] / 2;
  const faces: readonly (readonly Vec3[])[] = [
    [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]],
    [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]],
    [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]],
    [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]],
    [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]],
    [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]],
  ];
  for (const f of faces) {
    const ids = f.map((p, k) => pushVertex(a, cx + p[0], cy + p[1], cz + p[2], k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0));
    pushTriangle(a, ids[0]!, ids[1]!, ids[2]!, rgb);
    pushTriangle(a, ids[0]!, ids[2]!, ids[3]!, rgb);
  }
}

function validate(p: SceneParams, characterTris: number): number {
  if (!Number.isInteger(p.seed)) throw new RangeError('scene: seed must be an integer');
  if (!Number.isInteger(p.players) || p.players < 1 || p.players > FULL_SCENE_PLAYERS) {
    throw new RangeError(`scene: players must be 1..${FULL_SCENE_PLAYERS}`);
  }
  const fixed = FURNITURE_COUNT * BOX_TRIANGLES + p.players * characterTris;
  if (!Number.isInteger(p.triangles) || p.triangles < fixed + 10) {
    throw new RangeError(`scene: triangles must be an integer >= ${fixed + 10} for ${p.players} players`);
  }
  return p.triangles - fixed;
}

/** Generates an arena. Same params, same bytes, on every machine (GEN-002). */
export function generateScene(params: SceneParams): GeneratedScene {
  const character = createMannequin().mesh;
  const charTris = triangleCount(character);
  const reliefTris = validate(params, charTris);
  const rng = createRng(params.seed);
  const envTris = FURNITURE_COUNT * BOX_TRIANGLES + reliefTris;
  const quads = Math.floor(reliefTris / 2);
  const odd = reliefTris - quads * 2;
  // Each panel of q quads uses at most q + 3 * ceil(sqrt(q)) + 4 vertices.
  const maxVerts = FURNITURE_COUNT * 24 + quads + 5 * (3 * Math.ceil(Math.sqrt(quads)) + 6) + 3;
  const a: Arrays = {
    positions: new Float32Array(maxVerts * 3),
    uvs: new Float32Array(maxVerts * 2),
    indices: new Uint32Array(envTris * 3),
    faceColors: new Uint8Array(envTris * 3),
    v: 0,
    t: 0,
  };
  const [sx, sy, sz] = ARENA_SIZE;
  const hx = sx / 2, hz = sz / 2;
  const panels: readonly Panel[] = [
    { origin: [-hx, 0, -hz], u: [sx, 0, 0], w: [0, 0, sz], normal: [0, 1, 0] },
    { origin: [-hx, 0, -hz], u: [0, sy, 0], w: [sx, 0, 0], normal: [0, 0, 1] },
    { origin: [hx, 0, hz], u: [0, sy, 0], w: [-sx, 0, 0], normal: [0, 0, -1] },
    { origin: [-hx, 0, hz], u: [0, sy, 0], w: [0, 0, -sz], normal: [1, 0, 0] },
    { origin: [hx, 0, -hz], u: [0, sy, 0], w: [0, 0, sz], normal: [-1, 0, 0] },
  ];
  const share = [0.4, 0.15, 0.15, 0.15, 0.15];
  let given = 0;
  panels.forEach((p, i) => {
    const q = i === panels.length - 1 ? quads - given : Math.floor(quads * share[i]!);
    given += q;
    reliefPanel(a, p, q, rng);
  });
  if (odd === 1) {
    const i0 = pushVertex(a, -hx, sy, -hz, 0, 0);
    const i1 = pushVertex(a, hx, sy, -hz, 1, 0);
    const i2 = pushVertex(a, 0, sy, hz, 0.5, 1);
    pushTriangle(a, i0, i1, i2, [200, 200, 200]);
  }
  for (let f = 0; f < FURNITURE_COUNT; f++) {
    const size: Vec3 = [0.4 + rng.next() * 2, 0.4 + rng.next() * 2.5, 0.4 + rng.next() * 2];
    const centre: Vec3 = [(rng.next() - 0.5) * (sx - 4), size[1] / 2, (rng.next() - 0.5) * (sz - 4)];
    box(a, centre, size, [80 + rng.nextInt(160), 80 + rng.nextInt(160), 80 + rng.nextInt(160)]);
  }
  const characters: CharacterPlacement[] = [];
  for (let id = 0; id < params.players; id++) {
    characters.push({
      id,
      position: [(rng.next() - 0.5) * (sx - 2), 0, (rng.next() - 0.5) * (sz - 2)],
      yaw: rng.next() * Math.PI * 2,
      pose: rng.nextInt(8),
      paintSeed: rng.nextInt(0x7fffffff),
    });
  }
  const environment: Mesh = {
    positions: a.positions.slice(0, a.v * 3),
    uvs: a.uvs.slice(0, a.v * 2),
    indices: a.indices.slice(0, a.t * 3),
    faceColors: a.faceColors.slice(0, a.t * 3),
  };
  const total = a.t + params.players * charTris;
  if (total !== params.triangles) throw new Error(`scene: generated ${total} triangles, expected ${params.triangles}`);
  return { params, size: ARENA_SIZE, environment, character, characters, triangleCount: total };
}

/** The full-size benchmark arena (BENCH R01). */
export function fullScene(seed: number): GeneratedScene {
  return generateScene({ seed, triangles: FULL_SCENE_TRIANGLES, players: FULL_SCENE_PLAYERS });
}
