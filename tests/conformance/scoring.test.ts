/**
 * Conformance: exact scoring (SPEC SCORE-001..SCORE-009).
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { RoundRecord } from '../../src/game/scoring.js';
import { rankStandings, scoreRound } from '../../src/game/scoring.js';

const SEEK = 180_000;
const base: RoundRecord = {
  seekMs: SEEK,
  winner: 'hiders',
  hiders: [
    { id: 'h1', foundAtMs: 90_000, camoScore: 61 },
    { id: 'h2', foundAtMs: null, camoScore: 80 },
  ],
  seekers: [{ id: 's1', correctTagsMs: [90_000], wrongTags: 2 }],
};

describe('SCORE hiders', () => {
  it('SCORE-001 survival points are floor(100 * survived / seekMs)', () => {
    assert.equal(scoreRound(base).get('h1')!.survival, 50);
  });
  it('SCORE-002 surviving the whole round gives 100 survival + 50 bonus', () => {
    const s = scoreRound(base).get('h2')!;
    assert.equal(s.survival, 100);
    assert.equal(s.survivalBonus, 50);
  });
  it('SCORE-003 camouflage points are round(camoScore / 2) (61 -> 31, half rounds up)', () => {
    assert.equal(scoreRound(base).get('h1')!.camo, 31);
    assert.equal(scoreRound(base).get('h2')!.camo, 40);
  });
  it('SCORE-004 hider totals', () => {
    assert.equal(scoreRound(base).get('h1')!.total, 81);
    assert.equal(scoreRound(base).get('h2')!.total, 190);
  });
  it('SCORE-004b survival uses floor: found at 1 ms -> 0 survival', () => {
    const r = scoreRound({ ...base, hiders: [{ id: 'h', foundAtMs: 1, camoScore: 0 }] });
    assert.equal(r.get('h')!.survival, 0);
  });
});

describe('SCORE seekers', () => {
  it('SCORE-005 each find is worth 100 + floor(50 * remaining / seekMs)', () => {
    assert.equal(scoreRound(base).get('s1')!.finds, 125);
  });
  it('SCORE-006 each wrong tag costs 10', () => {
    assert.equal(scoreRound(base).get('s1')!.penalties, -20);
  });
  it('SCORE-007 accuracy bonus is round(25 * correct / (correct + wrong))', () => {
    assert.equal(scoreRound(base).get('s1')!.accuracy, 8);
  });
  it('SCORE-008 seekers get +50 each when the seekers win', () => {
    const r = scoreRound({ ...base, winner: 'seekers' });
    assert.equal(r.get('s1')!.teamBonus, 50);
    assert.equal(scoreRound(base).get('s1')!.teamBonus, 0);
  });
  it('SCORE-008b seeker total', () => assert.equal(scoreRound(base).get('s1')!.total, 113));
  it('SCORE-008c totals are floored at 0', () => {
    const r = scoreRound({ ...base, seekers: [{ id: 's', correctTagsMs: [], wrongTags: 30 }] });
    assert.equal(r.get('s')!.total, 0);
  });
  it('SCORE-008d no tags means no accuracy bonus', () => {
    const r = scoreRound({ ...base, seekers: [{ id: 's', correctTagsMs: [], wrongTags: 0 }] });
    assert.equal(r.get('s')!.accuracy, 0);
  });
  it('SCORE-008e a find at the very last millisecond still earns 100', () => {
    const r = scoreRound({ ...base, seekers: [{ id: 's', correctTagsMs: [SEEK - 1], wrongTags: 0 }] });
    assert.equal(r.get('s')!.finds, 100);
  });
});

describe('SCORE ranking', () => {
  it('SCORE-009 rank by total, then rounds survived, then join order', () => {
    const r = rankStandings([
      { id: 'a', total: 300, roundsSurvived: 1, joinOrder: 0 },
      { id: 'b', total: 300, roundsSurvived: 2, joinOrder: 1 },
      { id: 'c', total: 500, roundsSurvived: 0, joinOrder: 2 },
      { id: 'd', total: 300, roundsSurvived: 1, joinOrder: 3 },
    ]);
    assert.deepEqual(r.map((s) => s.id), ['c', 'b', 'a', 'd']);
  });
});
