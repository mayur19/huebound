/**
 * Conformance: room packages and built-in rooms (SPEC ROOM-001..ROOM-024).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_ROOMS, REQUIRED_ROOM_IDS } from '../../src/rooms/builtin.js';
import type { RoomErrorCode } from '../../src/rooms/package.js';
import { parseRoomPackage, serializeRoomPackage, validateRoomPackage } from '../../src/rooms/package.js';
import { buildRoomMesh, collisionAabbs } from '../../src/rooms/room.js';
import { triangleCount } from '../../src/mesh/mesh.js';
import { validPackage, variant } from '../helpers/room-package.js';

const expectError = (v: unknown, code: RoomErrorCode, path?: string) => {
  const errs = validateRoomPackage(v);
  assert.ok(errs.some((e) => e.code === code && (path === undefined || e.path === path)), `expected ${code} ${path ?? ''}, got ${JSON.stringify(errs)}`);
};

describe('ROOM validation', () => {
  it('ROOM-001 the reference package is valid', () => assert.deepEqual(validateRoomPackage(validPackage()), []));
  it('ROOM-002 non-objects are rejected', () => expectError([], 'E_NOT_OBJECT', ''));
  it('ROOM-003 wrong format string', () => expectError(variant((p) => { p.format = 'other'; }), 'E_FORMAT', '/format'));
  it('ROOM-004 unsupported version', () => expectError(variant((p) => { p.version = 2; }), 'E_VERSION', '/version'));
  it('ROOM-005 missing required field', () => expectError(variant((p) => { delete p.name; }), 'E_FIELD', '/name'));
  it('ROOM-006 unknown fields are rejected', () => expectError(variant((p) => { p.extra = 1; }), 'E_UNKNOWN_FIELD', '/extra'));
  it('ROOM-007 ids must match ^[a-z0-9-]{1,32}$', () => expectError(variant((p) => { p.objects[0].id = 'Table 1'; }), 'E_ID', '/objects/0/id'));
  it('ROOM-008 duplicate object ids', () => expectError(variant((p) => { p.objects[1].id = 'table'; }), 'E_DUP_ID', '/objects/1/id'));
  it('ROOM-009 room size limits', () => {
    expectError(variant((p) => { p.size = [1, 3, 6]; }), 'E_SIZE', '/size');
    expectError(variant((p) => { p.size = [6, 11, 6]; }), 'E_SIZE', '/size');
  });
  it('ROOM-010 colours are integer triples in 0-255', () => expectError(variant((p) => { p.wallColor = [0, 0, 256]; }), 'E_COLOR', '/wallColor'));
  it('ROOM-011 shape parameters are validated', () => {
    expectError(variant((p) => { p.objects[1].shape.segments = 2; }), 'E_SHAPE', '/objects/1/shape');
    expectError(variant((p) => { p.objects[0].shape = { kind: 'sphere', radius: 1 }; }), 'E_SHAPE', '/objects/0/shape');
  });
  it('ROOM-012a texture sizes must be powers of two up to 256', () => expectError(variant((p) => { p.textures[0].width = 3; }), 'E_TEXTURE_SIZE', '/textures/0'));
  it('ROOM-012b texture data length must equal w*h*4', () => expectError(variant((p) => { p.textures[0].rgbaBase64 = 'AAAA'; }), 'E_TEXTURE_DATA', '/textures/0/rgbaBase64'));
  it('ROOM-012c texture references must resolve', () => expectError(variant((p) => { p.objects[0].texture = 'missing'; }), 'E_TEXTURE_REF', '/objects/0/texture'));
  it('ROOM-013 objects must lie inside the room', () => expectError(variant((p) => { p.objects[1].position = [2.9, 0, 2]; }), 'E_OUT_OF_BOUNDS', '/objects/1'));
  it('ROOM-014a spawns must exist', () => expectError(variant((p) => { p.seekerSpawns = []; }), 'E_SPAWN', '/seekerSpawns'));
  it('ROOM-014b spawns may not be inside a collidable object', () => expectError(variant((p) => { p.hiderSpawns[0] = [0, 0, 0]; }), 'E_SPAWN', '/hiderSpawns/0'));
  it('ROOM-015 triangle budget of 20000', () => {
    expectError(variant((p) => {
      p.objects = Array.from({ length: 90 }, (_, i) => ({ id: `c${i}`, shape: { kind: 'cylinder', radius: 0.01, height: 0.1, segments: 64 }, position: [0, 0, 0], rotationY: 0, color: [0, 0, 0], collide: false }));
    }), 'E_TRIANGLE_BUDGET', '/objects');
  });
  it('ROOM-015b all errors are reported, sorted by path then code', () => {
    const errs = validateRoomPackage(variant((p) => { p.wallColor = 'red'; p.objects[0].id = 'BAD'; p.version = 9; }));
    assert.deepEqual(errs.map((e) => e.path), ['/objects/0/id', '/version', '/wallColor']);
  });
  it('ROOM-015c oversized packages are rejected before parsing', () => {
    const r = parseRoomPackage(' '.repeat(4 * 1024 * 1024 + 1));
    assert.ok(!r.ok && r.errors[0]!.code === 'E_PACKAGE_SIZE');
  });
  it('ROOM-015d invalid JSON yields E_JSON', () => {
    const r = parseRoomPackage('{');
    assert.ok(!r.ok && r.errors[0]!.code === 'E_JSON');
  });
});

describe('ROOM parse and serialise', () => {
  it('ROOM-016a parse builds a RoomDef and texture map', () => {
    const r = parseRoomPackage(JSON.stringify(validPackage()));
    assert.ok(r.ok);
    assert.equal(r.pkg.room.objects.length, 2);
    assert.equal(r.pkg.textures.get('checker')?.width, 2);
    assert.equal(r.pkg.objectTextures.get('table'), 'checker');
  });
  it('ROOM-016b serialise -> parse -> serialise is a fixed point', () => {
    const r = parseRoomPackage(JSON.stringify(validPackage()));
    assert.ok(r.ok);
    const text = serializeRoomPackage(r.pkg);
    const again = parseRoomPackage(text);
    assert.ok(again.ok);
    assert.equal(serializeRoomPackage(again.pkg), text);
    assert.ok(text.endsWith('\n'));
  });
  it('ROOM-016c canonical key order starts with format, version, id', () => {
    const r = parseRoomPackage(JSON.stringify(validPackage()));
    assert.ok(r.ok);
    assert.deepEqual(Object.keys(JSON.parse(serializeRoomPackage(r.pkg))).slice(0, 3), ['format', 'version', 'id']);
  });
});

describe('ROOM built-in rooms', () => {
  it('ROOM-020 there are exactly the six required built-in rooms', () => {
    assert.deepEqual(BUILTIN_ROOMS.map((r) => r.id).sort(), [...REQUIRED_ROOM_IDS].sort());
  });
  for (const id of REQUIRED_ROOM_IDS) {
    it(`ROOM-021 ${id}: valid, within budget, at least 12 objects, 6 hider spawns and 2 seeker spawns`, () => {
      const room = BUILTIN_ROOMS.find((r) => r.id === id);
      assert.ok(room, `missing built-in room ${id}`);
      assert.ok(triangleCount(buildRoomMesh(room)) <= 20_000);
      assert.ok(room.objects.length >= 12);
      assert.ok(room.hiderSpawns.length >= 6);
      assert.ok(room.seekerSpawns.length >= 2);
      assert.ok(collisionAabbs(room).length >= 6);
    });
  }
  it('ROOM-022 built-in room names are unique', () => {
    assert.equal(new Set(BUILTIN_ROOMS.map((r) => r.name)).size, BUILTIN_ROOMS.length);
    assert.equal(BUILTIN_ROOMS.length, 6);
  });
});
