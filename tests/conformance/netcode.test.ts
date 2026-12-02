/**
 * Conformance: collision, movement, prediction and reconciliation (SPEC PHYS-001..PHYS-006, NET-030..NET-034).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { CollisionWorld } from '../../src/physics/collide.js';
import { moveAndSlide, PLAYER_RADIUS } from '../../src/physics/collide.js';
import type { MoveInput, MoveState } from '../../src/net/prediction.js';
import { createPredictor, predict, reconcile, stepMovement } from '../../src/net/prediction.js';

const WORLD: CollisionWorld = {
  bounds: { min: [-5, 0, -5], max: [5, 3, 5] },
  solids: [{ min: [1, 0, -1], max: [2, 1, 1] }, { min: [-3, 0, -3], max: [-2, 0.2, -2] }],
};
const OPEN: CollisionWorld = { bounds: { min: [-50, 0, -50], max: [50, 10, 50] }, solids: [] };
const ground: MoveState = { position: [0, 0, 0], velocityY: 0, grounded: true };
const input = (seq: number, move: [number, number, number], extra: Partial<MoveInput> = {}): MoveInput => ({ seq, dtMs: 50, move, yaw: 0, jump: false, ...extra });
const run = (w: CollisionWorld, s: MoveState, inputs: MoveInput[]) => inputs.reduce((acc, i) => stepMovement(w, acc, i), s);
const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

describe('PHYS collision', () => {
  it('PHYS-001 free movement applies the delta', () => {
    const r = moveAndSlide(WORLD, [0, 0, 2], [0.5, 0, 0]);
    close(r.position[0], 0.5);
  });
  it('PHYS-002 walking into a box stops at its face minus the radius', () => {
    close(moveAndSlide(WORLD, [0, 0, 0], [3, 0, 0]).position[0], 1 - PLAYER_RADIUS);
  });
  it('PHYS-003 diagonal movement into a wall slides along it', () => {
    const r = moveAndSlide(WORLD, [0, 0, 0], [1, 0, 0.5]);
    close(r.position[0], 1 - PLAYER_RADIUS);
    close(r.position[2], 0.5);
  });
  it('PHYS-004 the room bounds cannot be left', () => {
    close(moveAndSlide(WORLD, [4, 0, 0], [5, 0, 0]).position[0], 5 - PLAYER_RADIUS);
  });
  it('PHYS-005 ledges up to 0.3 m are stepped onto', () => {
    const r = moveAndSlide(WORLD, [-2.5, 0, -1.5], [0, 0, -1]);
    close(r.position[1], 0.2);
  });
  it('PHYS-006 ledges above 0.3 m block', () => {
    close(moveAndSlide(WORLD, [1.5, 0, 2], [0, 0, -2]).position[2], 1 + PLAYER_RADIUS);
  });
});

describe('NET movement', () => {
  it('NET-030 1 s of forward input moves 4 m along -Z at yaw 0', () => {
    const s = run(OPEN, ground, Array.from({ length: 20 }, (_, i) => input(i, [0, 0, 1])));
    close(s.position[2], -4, 1e-9);
  });
  it('NET-030b strafe right at yaw 0 is +X', () => {
    close(run(OPEN, ground, [input(0, [1, 0, 0])]).position[0], 0.2, 1e-9);
  });
  it('NET-031 diagonal input is normalised', () => {
    const s = run(OPEN, ground, [input(0, [1, 0, 1])]);
    close(Math.hypot(s.position[0], s.position[2]), 0.2, 1e-9);
  });
  it('NET-031b yaw rotates the movement frame', () => {
    const s = run(OPEN, ground, [input(0, [0, 0, 1], { yaw: Math.PI / 2 })]);
    close(s.position[0], -0.2, 1e-9);
  });
  it('NET-032 a jump peaks at v^2 / 2g = 0.9 m (semi-implicit Euler within 5 cm)', () => {
    let s = stepMovement(OPEN, ground, input(0, [0, 0, 0], { jump: true, dtMs: 10 }));
    let peak = 0;
    for (let i = 1; i < 200; i++) {
      s = stepMovement(OPEN, s, input(i, [0, 0, 0], { dtMs: 10 }));
      peak = Math.max(peak, s.position[1]);
    }
    close(peak, 0.9, 0.05);
    assert.equal(s.grounded, true);
  });
  it('NET-033 movement is deterministic', () => {
    const inputs = Array.from({ length: 50 }, (_, i) => input(i, [Math.sin(i), 0, Math.cos(i)], { yaw: i * 0.1, jump: i % 17 === 0 }));
    assert.deepEqual(run(WORLD, ground, inputs), run(WORLD, ground, inputs));
  });
});

describe('NET prediction and reconciliation', () => {
  const inputs = Array.from({ length: 10 }, (_, i) => input(i + 1, [0, 0, 1]));
  it('NET-034a predict keeps inputs pending', () => {
    const p = inputs.reduce((acc, i) => predict(OPEN, acc, i), createPredictor(ground));
    assert.equal(p.pending.length, 10);
  });
  it('NET-034b agreeing server state leaves the prediction unchanged and drops acked inputs', () => {
    const p = inputs.reduce((acc, i) => predict(OPEN, acc, i), createPredictor(ground));
    const server = run(OPEN, ground, inputs.slice(0, 4));
    const r = reconcile(OPEN, p, server, 4);
    assert.deepEqual(r.pending.map((i) => i.seq), [5, 6, 7, 8, 9, 10]);
    close(r.state.position[2], p.state.position[2], 1e-9);
  });
  it('NET-034c a server correction is replayed on top of', () => {
    const p = inputs.reduce((acc, i) => predict(OPEN, acc, i), createPredictor(ground));
    const corrected: MoveState = { position: [1, 0, -0.8], velocityY: 0, grounded: true };
    const r = reconcile(OPEN, p, corrected, 4);
    close(r.state.position[0], 1, 1e-9);
    close(r.state.position[2], -0.8 - 6 * 0.2, 1e-9);
  });
  it('NET-034d stale acks are ignored', () => {
    const p = inputs.reduce((acc, i) => predict(OPEN, acc, i), createPredictor(ground));
    const r1 = reconcile(OPEN, p, run(OPEN, ground, inputs.slice(0, 6)), 6);
    const r2 = reconcile(OPEN, r1, run(OPEN, ground, inputs.slice(0, 3)), 3);
    assert.deepEqual(r2, r1);
  });
});
