import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { checkMirrorCancel } from '../js/engine.js';

describe('paper-fold engine.js', () => {
  it('cancels opposite-kind mirror shards only when folded', () => {
    const left = { side: 'left', offset: -60, y: 200, kind: 'crimson' };
    const right = { side: 'right', offset: 60, y: 205, kind: 'cobalt' };

    assert.equal(checkMirrorCancel(left, right, 0.2), false);
    assert.equal(checkMirrorCancel(left, right, 0.95), true);
  });
});
