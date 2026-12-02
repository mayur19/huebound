/**
 * Conformance: transport-independent game host (SPEC SRV-001..SRV-010).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { HostState, HostStep } from '../../src/server/host.js';
import { createHost, hostConnect, hostDisconnect, hostMessage, hostTick } from '../../src/server/host.js';

const send = (h: HostState, conn: string, msg: object, t = 0): HostStep => hostMessage(h, conn, JSON.stringify(msg), t);
const to = (s: HostStep, conn: string) => s.out.filter((o) => o.connId === conn).map((o) => o.msg);

function twoPlayersInLobby(): { h: HostState; code: string } {
  let h = createHost({ seed: 1, blocklist: ['meanie'] });
  h = hostConnect(h, 'c1', 0).host;
  h = hostConnect(h, 'c2', 0).host;
  h = send(h, 'c1', { type: 'hello', protocol: 1, name: 'One' }).host;
  h = send(h, 'c2', { type: 'hello', protocol: 1, name: 'Two' }).host;
  const created = send(h, 'c1', { type: 'create_lobby', visibility: 'private', roomId: 'kitchen', maxPlayers: 4 });
  const state = to(created, 'c1').find((m) => m.type === 'lobby_state');
  assert.ok(state && state.type === 'lobby_state');
  h = send(created.host, 'c2', { type: 'join_lobby', code: state.code }).host;
  return { h, code: state.code };
}

describe('SRV host', () => {
  it('SRV-001 hello is answered with welcome and a resume token', () => {
    let h = hostConnect(createHost({ seed: 1 }), 'c1', 0).host;
    const s = send(h, 'c1', { type: 'hello', protocol: 1, name: 'One' });
    const w = to(s, 'c1')[0];
    assert.ok(w && w.type === 'welcome' && w.resumeToken.length >= 16);
    h = s.host;
    assert.equal(h.connections.get('c1')?.playerId, w.playerId);
  });
  it('SRV-002 messages before hello are rejected with error not_welcomed', () => {
    const h = hostConnect(createHost({ seed: 1 }), 'c1', 0).host;
    const e = to(send(h, 'c1', { type: 'chat', text: 'hi' }), 'c1')[0];
    assert.ok(e && e.type === 'error' && e.code === 'not_welcomed');
  });
  it('SRV-003 a wrong protocol version closes the connection', () => {
    const h = hostConnect(createHost({ seed: 1 }), 'c1', 0).host;
    assert.deepEqual(send(h, 'c1', { type: 'hello', protocol: 99, name: 'One' }).close, ['c1']);
  });
  it('SRV-004 joining by code broadcasts lobby_state to both members', () => {
    const { h, code } = twoPlayersInLobby();
    const s = send(h, 'c2', { type: 'set_ready', ready: true });
    for (const c of ['c1', 'c2']) {
      const st = to(s, c).find((m) => m.type === 'lobby_state');
      assert.ok(st && st.type === 'lobby_state' && st.code === code && st.players.length === 2);
    }
  });
  it('SRV-005 chat is filtered and broadcast to the lobby', () => {
    const { h } = twoPlayersInLobby();
    const s = send(h, 'c1', { type: 'chat', text: 'hi meanie' });
    const m = to(s, 'c2').find((x) => x.type === 'chat');
    assert.ok(m && m.type === 'chat' && m.text === 'hi ******');
  });
  it('SRV-006 the sixth chat message within 10 s is rate limited', () => {
    let { h } = twoPlayersInLobby();
    let last: HostStep | null = null;
    for (let i = 0; i < 6; i++) { last = send(h, 'c1', { type: 'chat', text: `m${i}` }, i * 100); h = last.host; }
    const e = to(last!, 'c1').find((x) => x.type === 'error');
    assert.ok(e && e.type === 'error' && e.code === 'rate_limited');
  });
  it('SRV-007 malformed messages get error bad_message; 10 within 10 s close the connection', () => {
    let h = hostConnect(createHost({ seed: 1 }), 'c1', 0).host;
    let s = hostMessage(h, 'c1', '{oops', 0);
    assert.ok(to(s, 'c1').some((m) => m.type === 'error' && m.code === 'bad_message'));
    for (let i = 1; i < 10; i++) { h = s.host; s = hostMessage(h, 'c1', '{oops', i); }
    assert.deepEqual(s.close, ['c1']);
  });
  it('SRV-008 ping is answered with pong carrying both clocks', () => {
    let h = hostConnect(createHost({ seed: 1 }), 'c1', 0).host;
    h = send(h, 'c1', { type: 'hello', protocol: 1, name: 'One' }).host;
    const p = to(send(h, 'c1', { type: 'ping', clientTimeMs: 123 }, 5_000), 'c1')[0];
    assert.deepEqual(p, { type: 'pong', clientTimeMs: 123, serverTimeMs: 5_000 });
  });
  it('SRV-009 starting the match broadcasts the phase change', () => {
    let { h } = twoPlayersInLobby();
    h = send(h, 'c1', { type: 'set_ready', ready: true }).host;
    h = send(h, 'c2', { type: 'set_ready', ready: true }).host;
    const s = send(h, 'c1', { type: 'start_match' });
    for (const c of ['c1', 'c2']) assert.ok(to(s, c).some((m) => m.type === 'phase' && m.phase === 'countdown'));
  });
  it('SRV-010 a resumed session within the grace period keeps the player id', () => {
    let h = hostConnect(createHost({ seed: 1 }), 'c1', 0).host;
    const first = send(h, 'c1', { type: 'hello', protocol: 1, name: 'One' });
    const w = to(first, 'c1')[0];
    assert.ok(w && w.type === 'welcome');
    h = first.host;
    h = hostDisconnect(h, 'c1', 1_000).host;
    h = hostTick(h, 2_000).host;
    h = hostConnect(h, 'c9', 3_000).host;
    const again = to(send(h, 'c9', { type: 'hello', protocol: 1, name: 'One', resumeToken: w.resumeToken }, 3_000), 'c9')[0];
    assert.ok(again && again.type === 'welcome' && again.playerId === w.playerId);
  });
});
