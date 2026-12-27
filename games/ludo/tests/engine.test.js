import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canTokenMove, getGlobalTrackIndex, OUTER_TRACK } from '../js/engine.js';

describe('ludo engine.js', () => {
  it('has 52 outer track squares', () => {
    assert.equal(OUTER_TRACK.length, 52);
  });

  it('requires a 6 to exit yard and exact roll to finish', () => {
    assert.equal(canTokenMove(-1, 5), false);
    assert.equal(canTokenMove(-1, 6), true);
    assert.equal(canTokenMove(54, 2), true);
    assert.equal(canTokenMove(54, 3), false);
  });

  it('wraps global track indices modulo 52', () => {
    assert.equal(getGlobalTrackIndex(1, 45), (13 + 45) % 52);
    assert.equal(getGlobalTrackIndex(0, 52), null);
  });
});
