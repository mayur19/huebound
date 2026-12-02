/**
 * Conformance: wire protocol validation (SPEC NET-001..NET-016).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseClientMessage, validateClientMessage } from '../../src/protocol/validate.js';

const ok = (m: unknown) => assert.equal(validateClientMessage(m).ok, true, JSON.stringify(m));
const bad = (m: unknown) => assert.equal(validateClientMessage(m).ok, false, JSON.stringify(m));

describe('NET implemented messages', () => {
  it('NET-002 hello accepts an optional resume token', () => {
    ok({ type: 'hello', protocol: 1, name: 'Teal Owl' });
    ok({ type: 'hello', protocol: 1, name: 'Teal Owl', resumeToken: 'a'.repeat(32) });
    bad({ type: 'hello', protocol: 1, name: 'Teal Owl', resumeToken: 'short' });
  });
  it('NET-003 create_lobby validates visibility, room id and size', () => {
    ok({ type: 'create_lobby', visibility: 'private', roomId: 'kitchen', maxPlayers: 6 });
    bad({ type: 'create_lobby', visibility: 'secret', roomId: 'kitchen', maxPlayers: 6 });
    bad({ type: 'create_lobby', visibility: 'public', roomId: 'Kitchen!', maxPlayers: 6 });
    bad({ type: 'create_lobby', visibility: 'public', roomId: 'kitchen', maxPlayers: 11 });
  });
  it('NET-004 chat text is 1-200 characters', () => {
    ok({ type: 'chat', text: 'hi' });
    bad({ type: 'chat', text: '' });
    bad({ type: 'chat', text: 'x'.repeat(201) });
  });
  it('NET-005 tag direction must be within unit bounds', () => {
    ok({ type: 'tag', seq: 3, origin: [1, 1.6, 2], direction: [0, 0, -1], clientTimeMs: 1000 });
    bad({ type: 'tag', seq: 3, origin: [1, 1.6, 2], direction: [0, 0, -5], clientTimeMs: 1000 });
  });
  it('NET-006 arrays and primitives are not messages', () => {
    for (const m of [[], 'hello', 42, null]) bad(m);
  });
  it('NET-007 parse never throws on hostile input', () => {
    for (const raw of ['', '[', '{"type":', '"\\ud800"', '{"type":"chat","text":"\\u0000"}', '1e999']) {
      assert.doesNotThrow(() => parseClientMessage(raw));
    }
  });
});

describe('NET hide-phase messages (HB-041)', () => {
  it('NET-010 select_spot', () => {
    ok({ type: 'select_spot', position: [1, 0, -2], yaw: 0.5 });
    bad({ type: 'select_spot', position: [1, 0], yaw: 0.5 });
  });
  it('NET-011 select_pose takes a pose id', () => {
    ok({ type: 'select_pose', poseId: 'crouch' });
    bad({ type: 'select_pose', poseId: '' });
  });
  it('NET-012 paint_stroke validates tool, colour, radius and up to 64 points', () => {
    const base = { type: 'paint_stroke', strokeId: 1, tool: 'brush', color: [10, 20, 30], radiusPx: 8, points: [[1, 2], [3, 4]], view: { eye: [0, 1.6, 2], target: [0, 1, 0] } };
    ok(base);
    bad({ ...base, tool: 'spray' });
    bad({ ...base, color: [10, 20, 300] });
    bad({ ...base, radiusPx: 0 });
    bad({ ...base, points: Array.from({ length: 65 }, () => [0, 0]) });
    bad({ ...base, view: { eye: [0, 1.6, 2] } });
  });
  it('NET-013 undo, hide_confirm and viewer_queue_join', () => {
    ok({ type: 'undo', strokeId: 4 });
    ok({ type: 'hide_confirm' });
    ok({ type: 'viewer_queue_join', viewerName: 'Pixel Pal' });
    bad({ type: 'viewer_queue_join', viewerName: '' });
  });
});
