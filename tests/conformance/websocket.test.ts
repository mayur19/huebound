/**
 * Conformance: hand-written RFC 6455 framing (SPEC NET-050..NET-056).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { computeAcceptKey, decodeFrame, encodeFrame, pushFragment } from '../../src/net/ws-frame.js';

const hello = new TextEncoder().encode('Hello');
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join(' ');

describe('NET WebSocket handshake and framing', () => {
  it('NET-050a accept key matches the RFC 6455 example', () => {
    assert.equal(computeAcceptKey('dGhlIHNhbXBsZSBub25jZQ=='), 's3pPLMBiTxaQ9kYGzzhZRbK+xOo=');
  });
  it('NET-050b unmasked "Hello" text frame', () => {
    assert.equal(hex(encodeFrame({ fin: true, opcode: 0x1, payload: hello })), '81 05 48 65 6c 6c 6f');
  });
  it('NET-050c masked "Hello" frame from the RFC', () => {
    const f = encodeFrame({ fin: true, opcode: 0x1, payload: hello }, Uint8Array.from([0x37, 0xfa, 0x21, 0x3d]));
    assert.equal(hex(f), '81 85 37 fa 21 3d 7f 9f 4d 51 58');
  });
  it('NET-050d 256-byte payload uses the 16-bit length form', () => {
    const f = encodeFrame({ fin: true, opcode: 0x2, payload: new Uint8Array(256) });
    assert.equal(hex(f.subarray(0, 4)), '82 7e 01 00');
    assert.equal(f.length, 260);
  });
  it('NET-050e 65536-byte payload uses the 64-bit length form', () => {
    const f = encodeFrame({ fin: true, opcode: 0x2, payload: new Uint8Array(65536) });
    assert.equal(hex(f.subarray(0, 10)), '82 7f 00 00 00 00 00 01 00 00');
  });
  it('NET-051 server decodes and unmasks a masked client frame', () => {
    const r = decodeFrame(Uint8Array.from([0x81, 0x85, 0x37, 0xfa, 0x21, 0x3d, 0x7f, 0x9f, 0x4d, 0x51, 0x58]), 'server');
    assert.ok(r.kind === 'frame');
    assert.equal(new TextDecoder().decode(r.frame.payload), 'Hello');
    assert.equal(r.bytesUsed, 11);
  });
  it('NET-052 partial input reports incomplete', () => {
    assert.deepEqual(decodeFrame(Uint8Array.from([0x81, 0x85, 0x37]), 'server'), { kind: 'incomplete' });
  });
  it('NET-053 server rejects unmasked client frames with 1002', () => {
    const r = decodeFrame(Uint8Array.from([0x81, 0x05, 0x48, 0x65, 0x6c, 0x6c, 0x6f]), 'server');
    assert.ok(r.kind === 'error' && r.closeCode === 1002);
  });
  it('NET-054 payloads over 1 MiB are rejected with 1009 before buffering', () => {
    const header = Uint8Array.from([0x82, 0xff, 0, 0, 0, 0, 0, 0x20, 0, 0, 1, 2, 3, 4]);
    const r = decodeFrame(header, 'server');
    assert.ok(r.kind === 'error' && r.closeCode === 1009);
  });
  it('NET-055a control frames longer than 125 bytes are a protocol error', () => {
    const f = Uint8Array.from([0x89, 0xfe, 0x00, 0x7e, 1, 2, 3, 4, ...new Uint8Array(126)]);
    const r = decodeFrame(f, 'server');
    assert.ok(r.kind === 'error' && r.closeCode === 1002);
  });
  it('NET-055b fragmented control frames are a protocol error', () => {
    const r = decodeFrame(Uint8Array.from([0x09, 0x80, 1, 2, 3, 4]), 'server');
    assert.ok(r.kind === 'error' && r.closeCode === 1002);
  });
  it('NET-055c reserved bits set without an extension are a protocol error', () => {
    const r = decodeFrame(Uint8Array.from([0xc1, 0x80, 1, 2, 3, 4]), 'server');
    assert.ok(r.kind === 'error' && r.closeCode === 1002);
  });
  it('NET-056a fragments reassemble into one text message', () => {
    let r = { opcode: null, parts: [] } as Parameters<typeof pushFragment>[0];
    const a = pushFragment(r, { fin: false, opcode: 0x1, payload: new TextEncoder().encode('Hel') });
    assert.equal(a.message, null);
    r = a.reassembler;
    const b = pushFragment(r, { fin: true, opcode: 0x0, payload: new TextEncoder().encode('lo') });
    assert.equal(new TextDecoder().decode(b.message!.data), 'Hello');
  });
  it('NET-056b a continuation without a start is an error', () => {
    const r = pushFragment({ opcode: null, parts: [] }, { fin: true, opcode: 0x0, payload: hello });
    assert.ok(r.error !== null);
  });
  it('NET-056c a new data frame inside a fragmented message is an error', () => {
    const a = pushFragment({ opcode: null, parts: [] }, { fin: false, opcode: 0x1, payload: hello });
    assert.ok(pushFragment(a.reassembler, { fin: true, opcode: 0x1, payload: hello }).error !== null);
  });
});
