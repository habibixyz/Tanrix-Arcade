export const BOARD_SIZE = 600;
export const FRAME_PAD = 36;
export const POCKET_R = 24;
export const COIN_R = 13.5;
export const STRIKER_R = 17.5;
export const FRICTION = 0.986;

export const POCKETS = [
  { x: FRAME_PAD + 14, y: FRAME_PAD + 14 },
  { x: BOARD_SIZE - FRAME_PAD - 14, y: FRAME_PAD + 14 },
  { x: FRAME_PAD + 14, y: BOARD_SIZE - FRAME_PAD - 14 },
  { x: BOARD_SIZE - FRAME_PAD - 14, y: BOARD_SIZE - FRAME_PAD - 14 },
];

export function createInitialCoins() {
  const cx = BOARD_SIZE / 2;
  const cy = BOARD_SIZE / 2;
  const coins = [{ id: 'queen', kind: 'queen', x: cx, y: cy, vx: 0, vy: 0, r: COIN_R, pocketed: false }];

  // Inner ring (6 coins alternating white/black)
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const dist = COIN_R * 2.15;
    coins.push({
      id: `in-${i}`,
      kind: i % 2 === 0 ? 'white' : 'black',
      x: cx + Math.cos(a) * dist,
      y: cy + Math.sin(a) * dist,
      vx: 0,
      vy: 0,
      r: COIN_R,
      pocketed: false,
    });
  }

  // Outer ring (12 coins)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const dist = COIN_R * 4.25;
    coins.push({
      id: `out-${i}`,
      kind: i % 2 === 0 ? 'white' : 'black',
      x: cx + Math.cos(a) * dist,
      y: cy + Math.sin(a) * dist,
      vx: 0,
      vy: 0,
      r: COIN_R,
      pocketed: false,
    });
  }

  return coins;
}

export function resolveCircleCollision(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist === 0 || dist >= minDist) return false;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;

  a.x -= nx * overlap * 0.5;
  a.y -= ny * overlap * 0.5;
  b.x += nx * overlap * 0.5;
  b.y += ny * overlap * 0.5;

  const dvx = a.vx - b.vx;
  const dvy = a.vy - b.vy;
  const relVel = dvx * nx + dvy * ny;
  if (relVel <= 0) return false;

  const restitution = 0.88;
  const ma = a.kind === 'striker' ? 1.5 : 1.0;
  const mb = b.kind === 'striker' ? 1.5 : 1.0;
  const j = (-(1 + restitution) * relVel) / (1 / ma + 1 / mb);

  a.vx += (j / ma) * nx;
  a.vy += (j / ma) * ny;
  b.vx -= (j / mb) * nx;
  b.vy -= (j / mb) * ny;
  return true;
}

export function stepPhysics(bodies) {
  let moving = false;
  const pocketed = [];
  const minBound = FRAME_PAD;
  const maxBound = BOARD_SIZE - FRAME_PAD;

  for (const b of bodies) {
    if (b.pocketed) continue;
    b.x += b.vx;
    b.y += b.vy;
    b.vx *= FRICTION;
    b.vy *= FRICTION;
    if (Math.hypot(b.vx, b.vy) < 0.08) {
      b.vx = 0;
      b.vy = 0;
    } else {
      moving = true;
    }

    // Wall rebounds
    if (b.x - b.r < minBound) { b.x = minBound + b.r; b.vx = Math.abs(b.vx) * 0.85; }
    if (b.x + b.r > maxBound) { b.x = maxBound - b.r; b.vx = -Math.abs(b.vx) * 0.85; }
    if (b.y - b.r < minBound) { b.y = minBound + b.r; b.vy = Math.abs(b.vy) * 0.85; }
    if (b.y + b.r > maxBound) { b.y = maxBound - b.r; b.vy = -Math.abs(b.vy) * 0.85; }

    // Pocket check
    for (const p of POCKETS) {
      if (Math.hypot(b.x - p.x, b.y - p.y) <= POCKET_R - 2) {
        b.pocketed = true;
        b.vx = 0;
        b.vy = 0;
        pocketed.push(b);
        break;
      }
    }
  }

  for (let i = 0; i < bodies.length; i++) {
    if (bodies[i].pocketed) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      if (bodies[j].pocketed) continue;
      resolveCircleCollision(bodies[i], bodies[j]);
    }
  }

  return { moving, pocketed };
}
