/**
 * Conformance: computer players (SPEC BOT-001..BOT-013). These cases are slow by nature (up to ~60 s total).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { HidePlan } from '../../src/bots/hider-bot.js';
import { planHide } from '../../src/bots/hider-bot.js';
import { simulateSeek } from '../../src/bots/seeker-bot.js';
import { textureFromFn } from '../../src/render/texture.js';
import { KITCHEN } from '../../src/rooms/kitchen.js';
import { collisionAabbs } from '../../src/rooms/room.js';

const inside = (p: readonly number[]) => Math.abs(p[0]!) <= KITCHEN.size[0] / 2 && Math.abs(p[2]!) <= KITCHEN.size[2] / 2;
const whiteStatue = (x: number, z: number): HidePlan => ({
  position: [x, 0, z], yaw: 0, poseId: 'stand', texture: textureFromFn(256, 256, () => [255, 255, 255, 255]), expectedScore: 0,
});

describe('BOT hider', () => {
  it('BOT-001 plans are deterministic per seed', () => {
    const a = planHide(KITCHEN, { seed: 1, candidates: 8 });
    const b = planHide(KITCHEN, { seed: 1, candidates: 8 });
    assert.deepEqual(a.position, b.position);
    assert.equal(a.poseId, b.poseId);
    assert.deepEqual(Array.from(a.texture.data), Array.from(b.texture.data));
  });
  it('BOT-002 the chosen spot is inside the room and not inside a solid', () => {
    const p = planHide(KITCHEN, { seed: 2, candidates: 8 });
    assert.ok(inside(p.position));
    for (const box of collisionAabbs(KITCHEN)) {
      const inBox = p.position[0] > box.min[0] && p.position[0] < box.max[0] && p.position[2] > box.min[2] && p.position[2] < box.max[2] && box.max[1] > 0.3;
      assert.ok(!inBox, 'hider placed inside a solid');
    }
  });
  it('BOT-003 the bot reaches a camouflage score of at least 55 in the kitchen (seeds 1-3)', () => {
    for (const seed of [1, 2, 3]) {
      const p = planHide(KITCHEN, { seed });
      assert.ok(p.expectedScore >= 55, `seed ${seed}: ${p.expectedScore}`);
    }
  });
  it('BOT-004 planning with 24 candidates takes under 20 s', () => {
    const t0 = performance.now();
    planHide(KITCHEN, { seed: 4, candidates: 24 });
    assert.ok(performance.now() - t0 < 20_000);
  });
});

describe('BOT seeker', () => {
  it('BOT-010 finds an unpainted standing hider in the open within 60 s of game time', () => {
    const r = simulateSeek(KITCHEN, [whiteStatue(-1, 1.5)], 1, 180_000);
    assert.deepEqual(r.foundOrder, [0]);
    assert.ok(r.foundAtMs[0]! <= 60_000, `found at ${r.foundAtMs[0]}`);
  });
  it('BOT-011 finds three unpainted hiders within the seek time', () => {
    const r = simulateSeek(KITCHEN, [whiteStatue(-1, 1.5), whiteStatue(2.5, 2.5), whiteStatue(-2.5, -2)], 2, 180_000);
    assert.equal(r.foundOrder.length, 3);
  });
  it('BOT-012 wrong tags stay at or below 20% of all tags', () => {
    const r = simulateSeek(KITCHEN, [whiteStatue(-1, 1.5), whiteStatue(2.5, 2.5)], 3, 180_000);
    assert.ok(r.wrongTags <= 0.2 * (r.wrongTags + r.foundOrder.length));
  });
  it('BOT-013 simulations are deterministic per seed', () => {
    const hs = [whiteStatue(-1, 1.5), whiteStatue(2.5, 2.5)];
    assert.deepEqual(simulateSeek(KITCHEN, hs, 9, 60_000), simulateSeek(KITCHEN, hs, 9, 60_000));
  });
  it('BOT-014 a hider planned by the hider bot survives the seeker bot longer than a white statue (median of 3 seeds)', () => {
    const plan = planHide(KITCHEN, { seed: 5 });
    const t = (h: HidePlan) => [1, 2, 3].map((s) => { const r = simulateSeek(KITCHEN, [h], s, 180_000); return r.foundAtMs[0] ?? 180_000; }).sort((a, b) => a - b)[1]!;
    assert.ok(t(plan) > t(whiteStatue(plan.position[0], plan.position[2])));
  });
});
