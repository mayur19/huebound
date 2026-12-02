import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createFrame, frameHash } from '../../src/core/frame.js';
import { generateMatchScript, HIDE_TICKS, InputField, INPUT_STRIDE, inputAt } from '../../src/gen/match-gen.js';
import { generateScene } from '../../src/gen/scene-gen.js';
import { triangleCount } from '../../src/mesh/mesh.js';
import {
  compareCheckpoint, float64ToHex, hexToFloat64, parseFrameReplay, serializeFrameReplay, verifyFrameReplay,
  FRAME_REPLAY_FORMAT, FRAME_REPLAY_VERSION, type FrameReplay, type FrameReplayHeader,
} from '../../src/replay/frame-replay.js';

const HEADER: FrameReplayHeader = {
  format: FRAME_REPLAY_FORMAT, version: FRAME_REPLAY_VERSION, sceneSeed: 3, triangles: 50_000, matchSeed: 4,
  players: 4, seekers: 1, ticks: 90, width: 8, height: 6, checkpointEvery: 30,
};

function frameWithPixel(x: number, y: number, v: number): ReturnType<typeof createFrame> {
  const f = createFrame(8, 6);
  f.color[(y * 8 + x) * 4] = v;
  return f;
}

function replayFor(frames: readonly ReturnType<typeof createFrame>[], scores: readonly number[][]): FrameReplay {
  return {
    header: HEADER,
    checkpoints: frames.map((f, i) => ({ tick: i * 30, frameHash: frameHash(f), scores: scores[i]!.map(float64ToHex), rgba: btoa(String.fromCharCode(...f.color)) })),
  };
}

describe('frame replays (SPEC FREP)', () => {
  it('FREP-003 float64 hex round-trips every bit', () => {
    for (const x of [0, -0, 1, 0.1 + 0.2, Number.MIN_VALUE, 1e308, -123.456]) {
      assert.ok(Object.is(hexToFloat64(float64ToHex(x)), x));
    }
    assert.notEqual(float64ToHex(0.3), float64ToHex(0.1 + 0.2));
  });
  it('FREP-002 serialises and parses losslessly', () => {
    const r = replayFor([createFrame(8, 6), frameWithPixel(1, 1, 9)], [[1, 2, 3], [4, 5, 6]]);
    const parsed = parseFrameReplay(serializeFrameReplay(r));
    assert.ok(parsed.ok);
    if (parsed.ok) assert.deepEqual(parsed.replay, r);
  });
  it('FREP-002 rejects bad headers and out-of-order checkpoints with a line number', () => {
    const r = replayFor([createFrame(8, 6), createFrame(8, 6)], [[1, 2, 3], [1, 2, 3]]);
    const lines = serializeFrameReplay(r).trim().split('\n');
    const swapped = [lines[0], lines[2], lines[1]].join('\n');
    assert.deepEqual(parseFrameReplay(swapped), { ok: false, error: 'invalid checkpoint field: tick order', line: 3 });
    assert.equal(parseFrameReplay('{"format":"other"}').ok, false);
  });
  it('FREP-005 one differing pixel fails and is located from the golden frame', () => {
    const golden = frameWithPixel(0, 0, 0);
    const r = replayFor([golden], [[1, 2, 3]]);
    const m = compareCheckpoint(HEADER, r.checkpoints[0]!, { frame: frameWithPixel(6, 4, 1), scores: [1, 2, 3] });
    assert.equal(m.length, 1);
    const first = m[0]!;
    assert.equal(first.kind, 'frame');
    if (first.kind === 'frame') assert.deepEqual(first.pixel && [first.pixel.x, first.pixel.y, first.pixel.differingPixels], [6, 4, 1]);
  });
  it('FREP-005 a score differing in the last bit fails', () => {
    const r = replayFor([createFrame(8, 6)], [[0.3, 2, 3]]);
    const m = compareCheckpoint(HEADER, r.checkpoints[0]!, { frame: createFrame(8, 6), scores: [0.1 + 0.2, 2, 3] });
    assert.deepEqual(m.map((x) => x.kind), ['score']);
  });
  it('FREP-005 verify walks checkpoints in order and reports runner errors', () => {
    const frames = [createFrame(8, 6), frameWithPixel(2, 2, 7), frameWithPixel(3, 3, 7)];
    const r = replayFor(frames, [[1, 1, 1], [2, 2, 2], [3, 3, 3]]);
    const ticks: number[] = [];
    const good = verifyFrameReplay(r, { runTo: (t) => { ticks.push(t); return { frame: frames[t / 30]!, scores: [t / 30 + 1, t / 30 + 1, t / 30 + 1] }; } });
    assert.deepEqual([good.ok, good.checkpointsChecked, ticks], [true, 3, [0, 30, 60]]);
    const bad = verifyFrameReplay(r, { runTo: () => { throw new Error('boom'); } });
    assert.deepEqual(bad.mismatches, [{ kind: 'error', tick: 0, message: 'boom' }]);
  });
});

describe('generators (SPEC GEN)', () => {
  it('GEN-001 produces exactly the requested triangle count', () => {
    for (const triangles of [60_000, 60_001, 123_457]) {
      const s = generateScene({ seed: 7, triangles, players: 64 });
      assert.equal(s.triangleCount, triangles);
      assert.equal(triangleCount(s.environment) + 64 * triangleCount(s.character), triangles);
      assert.equal(s.characters.length, 64);
    }
  });
  it('GEN-002 is deterministic and seed-sensitive', () => {
    const a = generateScene({ seed: 11, triangles: 60_000, players: 8 });
    const b = generateScene({ seed: 11, triangles: 60_000, players: 8 });
    const c = generateScene({ seed: 12, triangles: 60_000, players: 8 });
    assert.deepEqual(a.environment.positions, b.environment.positions);
    assert.deepEqual(a.characters, b.characters);
    assert.notDeepEqual(a.environment.positions, c.environment.positions);
  });
  it('GEN-003 rejects impossible requests', () => {
    assert.throws(() => generateScene({ seed: 1, triangles: 100, players: 64 }), RangeError);
    assert.throws(() => generateScene({ seed: 1, triangles: 60_000, players: 65 }), RangeError);
  });
  it('GEN-011 match scripts are deterministic; seekers are frozen while hiders hide', () => {
    const p = { seed: 5, players: 64, ticks: HIDE_TICKS + 30, seekers: 16 };
    const a = generateMatchScript(p);
    assert.deepEqual(a.inputs, generateMatchScript(p).inputs);
    assert.equal(a.inputs.length, p.ticks * 64 * INPUT_STRIDE);
    for (let s = 0; s < 16; s++) assert.ok(inputAt(a, 100, s).every((x) => x === 0));
    assert.ok(Array.from({ length: 48 }, (_, h) => inputAt(a, 100, 16 + h)[InputField.MoveX]).some((x) => x !== 0));
  });
});
