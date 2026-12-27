import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { squareToXY, resolveSquareMove } from '../js/board.js';

describe('snakes-and-ladders board.js', () => {
  it('maps square 1 to bottom-left and 100 to top-left', () => {
    const s1 = squareToXY(1, 600);
    const s100 = squareToXY(100, 600);
    assert.ok(s1.x < 60 && s1.y > 540);
    assert.ok(s100.x < 60 && s100.y < 60);
  });

  it('triggers ladders, snakes, and exact-100 overshot rule', () => {
    assert.equal(resolveSquareMove(1, 3).final, 25); // 4 -> ladder to 25
    assert.equal(resolveSquareMove(25, 2).final, 5); // 27 -> snake to 5
    assert.equal(resolveSquareMove(98, 5).event, 'overshot');
  });
});
