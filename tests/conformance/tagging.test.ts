/**
 * Conformance: server-side tag raycasts and lag compensation (SPEC TAG-001..TAG-013).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { translation } from '../../src/math/mat4.js';
import { transformMesh } from '../../src/mesh/mesh.js';
import { createBox, createQuad } from '../../src/mesh/primitives.js';
import { raycastMesh } from '../../src/game/raycast.js';
import { createSnapshotHistory, MAX_REWIND_MS, recordSnapshot, resolveTag, rewindTime, sampleHistory } from '../../src/game/tagging.js';
import { buildRoomMesh } from '../../src/rooms/room.js';
import { KITCHEN } from '../../src/rooms/kitchen.js';

const quadAt = (z: number) => transformMesh(createQuad(2, 2, [0, 0, 0]), translation([0, 0, z]));
const fwd = { origin: [0, 0, 0] as const, direction: [0, 0, -1] as const };
const EMPTY_ROOM = { positions: new Float32Array(0), indices: new Uint32Array(0), faceColors: new Uint8Array(0), uvs: new Float32Array(0) };
const body = (id: string, z: number, x = 0) => ({ playerId: id, mesh: transformMesh(createBox([0.6, 1.8, 0.4], [255, 255, 255]), translation([x, 0, z])) });

describe('TAG raycast', () => {
  it('TAG-001a hits a quad in front at the right distance', () => {
    const h = raycastMesh(fwd, quadAt(-3), 10);
    assert.ok(h !== null && Math.abs(h.t - 3) < 1e-9);
  });
  it('TAG-001b is two-sided', () => {
    const h = raycastMesh({ origin: [0, 0, -6], direction: [0, 0, 1] }, quadAt(-3), 10);
    assert.ok(h !== null && Math.abs(h.t - 3) < 1e-9);
  });
  it('TAG-001c misses beyond maxDist and behind the origin', () => {
    assert.equal(raycastMesh(fwd, quadAt(-3), 2.5), null);
    assert.equal(raycastMesh(fwd, quadAt(3), 10), null);
  });
  it('TAG-001d returns the nearest of several triangles', () => {
    const box = transformMesh(createBox([1, 1, 1], [0, 0, 0]), translation([0, 0, -5]));
    const h = raycastMesh(fwd, box, 10);
    assert.ok(h !== null && Math.abs(h.t - 4.5) < 1e-9);
  });
  it('TAG-001e a ray through a shared edge still hits', () => {
    const h = raycastMesh({ origin: [0.25, 0.25, 0], direction: [0, 0, -1] }, quadAt(-1), 10);
    assert.ok(h !== null);
  });
});

describe('TAG resolution', () => {
  it('TAG-002 nearest hider along the ray is tagged', () => {
    const r = resolveTag(fwd, [body('far', -5), body('near', -2)], EMPTY_ROOM);
    assert.equal(r.targetId, 'near');
  });
  it('TAG-003 room geometry in front of the hider blocks the tag', () => {
    const wall = quadAt(-1);
    assert.equal(resolveTag(fwd, [body('h', -3)], wall).targetId, null);
  });
  it('TAG-004 tags beyond 6 m miss', () => {
    assert.equal(resolveTag(fwd, [body('h', -6.5)], EMPTY_ROOM).targetId, null);
    assert.equal(resolveTag(fwd, [body('h', -5.5)], EMPTY_ROOM).targetId, 'h');
  });
  it('TAG-005 a near miss beside the hider is a wrong tag', () => {
    assert.equal(resolveTag(fwd, [body('h', -3, 0.5)], EMPTY_ROOM).targetId, null);
  });
  it('TAG-006 the kitchen table top blocks a tag aimed at a hider behind it', () => {
    const room = buildRoomMesh(KITCHEN);
    const r = resolveTag({ origin: [0.5, 0.76, 3], direction: [0, 0, -1] }, [body('h', -2, 0.5)], room);
    assert.equal(r.targetId, null);
  });
});

describe('TAG lag compensation', () => {
  const snap = (x: number) => [{ playerId: 'h', position: [x, 0, -3] as const, yaw: 0 }];
  it('TAG-010 history drops entries older than 1000 ms', () => {
    let h = createSnapshotHistory();
    for (let t = 0; t <= 2000; t += 50) h = recordSnapshot(h, t, snap(t / 1000));
    assert.ok(h.entries[0]!.timeMs >= 1000);
  });
  it('TAG-010b timestamps must increase', () => {
    const h = recordSnapshot(createSnapshotHistory(), 100, snap(0));
    assert.throws(() => recordSnapshot(h, 100, snap(1)), RangeError);
  });
  it('TAG-011a interpolates linearly between snapshots', () => {
    let h = recordSnapshot(createSnapshotHistory(), 0, snap(0));
    h = recordSnapshot(h, 100, snap(1));
    assert.ok(Math.abs(sampleHistory(h, 25)[0]!.position[0] - 0.25) < 1e-9);
  });
  it('TAG-011b yaw interpolates along the shortest arc', () => {
    let h = recordSnapshot(createSnapshotHistory(), 0, [{ playerId: 'h', position: [0, 0, 0], yaw: 3.0 }]);
    h = recordSnapshot(h, 100, [{ playerId: 'h', position: [0, 0, 0], yaw: -3.0 }]);
    const yaw = sampleHistory(h, 50)[0]!.yaw;
    assert.ok(Math.abs(Math.abs(yaw) - Math.PI) < 1e-9, `yaw ${yaw}`);
  });
  it('TAG-011c samples outside the stored range clamp to the ends', () => {
    let h = recordSnapshot(createSnapshotHistory(), 100, snap(1));
    h = recordSnapshot(h, 200, snap(2));
    assert.equal(sampleHistory(h, 0)[0]!.position[0], 1);
    assert.equal(sampleHistory(h, 999)[0]!.position[0], 2);
  });
  it('TAG-011d bodies present in only one snapshot use that snapshot', () => {
    let h = recordSnapshot(createSnapshotHistory(), 0, snap(0));
    h = recordSnapshot(h, 100, [...snap(1), { playerId: 'new', position: [5, 0, 0], yaw: 0 }]);
    assert.deepEqual(sampleHistory(h, 50).find((b) => b.playerId === 'new')?.position, [5, 0, 0]);
  });
  it('TAG-012a rewind is rtt/2 + interpolation delay', () => assert.equal(rewindTime(10_000, 80, 100), 9_860));
  it('TAG-012b rewind is capped at 250 ms', () => {
    assert.equal(MAX_REWIND_MS, 250);
    assert.equal(rewindTime(10_000, 600, 100), 9_750);
  });
});
