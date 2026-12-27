import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialCoins, stepPhysics, POCKETS } from '../js/physics.js';

describe('carrom physics.js', () => {
  it('spawns 19 coins (9 white, 9 black, 1 queen)', () => {
    const coins = createInitialCoins();
    assert.equal(coins.length, 19);
    assert.equal(coins.filter((c) => c.kind === 'white').length, 9);
    assert.equal(coins.filter((c) => c.kind === 'black').length, 9);
    assert.equal(coins.filter((c) => c.kind === 'queen').length, 1);
  });

  it('pockets a coin entering a corner pocket', () => {
    const coin = { id: 't', kind: 'white', x: POCKETS[0].x, y: POCKETS[0].y, vx: 0, vy: 0, r: 13.5, pocketed: false };
    const res = stepPhysics([coin]);
    assert.equal(coin.pocketed, true);
    assert.equal(res.pocketed.length, 1);
  });
});
