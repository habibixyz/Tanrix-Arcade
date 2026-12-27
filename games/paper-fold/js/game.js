import { checkMirrorCancel } from './engine.js';

const BEST_KEY = 'paper_fold_best_v1';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score-display');
const bestEl = document.getElementById('best-display');
const comboPill = document.getElementById('combo-pill');
const comboText = document.getElementById('combo-text');
const startOverlay = document.getElementById('start-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const finalScoreEl = document.getElementById('final-score');
const finalBestEl = document.getElementById('final-best');
const btnStart = document.getElementById('btn-start');
const btnRetry = document.getElementById('btn-retry');

let width = 0;
let height = 0;
let dpr = 1;
let state = 'menu';
let holding = false;
let foldProgress = 0; // 0 = open, 1 = folded left-onto-right
let score = 0;
let best = 0;
let combo = 1;
let speed = 175;
let spawnTimer = 0;

try {
  best = Number(localStorage.getItem(BEST_KEY) || 0);
} catch (_) {
  best = 0;
}
bestEl.textContent = best;

const shards = [];
const particles = [];

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function spawnPair() {
  const halfW = Math.min(180, width * 0.4);
  const offset = 38 + Math.random() * (halfW - 54);
  const isPair = Math.random() < 0.72;
  const leftKind = Math.random() < 0.5 ? 'crimson' : 'cobalt';

  shards.push({
    side: 'left',
    offset: -offset,
    y: -24,
    r: 14,
    kind: leftKind,
  });

  if (isPair) {
    shards.push({
      side: 'right',
      offset,
      y: -24 + (Math.random() - 0.5) * 14,
      r: 14,
      kind: leftKind === 'crimson' ? 'cobalt' : 'crimson',
    });
  }
}

function spawnConfetti(x, y, color) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 60 + Math.random() * 170;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      r: 2 + Math.random() * 3,
      life: 0.45,
      maxLife: 0.45,
      color,
    });
  }
}

function startGame() {
  state = 'playing';
  holding = false;
  foldProgress = 0;
  score = 0;
  combo = 1;
  speed = 175;
  spawnTimer = 0.25;
  shards.length = 0;
  particles.length = 0;
  scoreEl.textContent = '0';
  comboPill.classList.add('hidden');
  startOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
}

function endGame() {
  state = 'gameover';
  holding = false;
  if (Math.floor(score) > best) {
    best = Math.floor(score);
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch (_) {}
    bestEl.textContent = best;
  }
  finalScoreEl.textContent = Math.floor(score);
  finalBestEl.textContent = best;
  gameoverOverlay.classList.remove('hidden');
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (state === 'playing') holding = true;
});
window.addEventListener('pointerup', () => { holding = false; });
window.addEventListener('pointercancel', () => { holding = false; });
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    e.preventDefault();
    if (state !== 'playing') startGame();
    else holding = true;
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') holding = false;
});
btnStart.addEventListener('click', startGame);
btnRetry.addEventListener('click', startGame);

let lastTs = performance.now();
function loop(ts) {
  const dt = Math.min(0.033, Math.max(0.001, (ts - lastTs) / 1000));
  lastTs = ts;

  const targetFold = holding ? 1 : 0;
  foldProgress += (targetFold - foldProgress) * Math.min(1, dt * 16);

  if (state === 'playing') {
    speed = Math.min(360, 175 + score * 0.45);
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnPair();
      spawnTimer = Math.max(0.55, 1.25 - score * 0.0025);
    }

    const creaseX = width / 2;
    const playerY = height - 96;

    for (let i = shards.length - 1; i >= 0; i--) {
      const s = shards[i];
      s.y += speed * dt;

      if (s.y > height + 30) {
        shards.splice(i, 1);
        score += 1;
      }
    }

    // Check mirror cancellations when folded
    for (let i = shards.length - 1; i >= 0; i--) {
      const a = shards[i];
      if (!a || a.side !== 'left') continue;
      for (let j = shards.length - 1; j >= 0; j--) {
        const b = shards[j];
        if (!b || b.side !== 'right') continue;
        if (checkMirrorCancel(a, b, foldProgress)) {
          const sx = creaseX + b.offset;
          spawnConfetti(sx, b.y, '#b53127');
          spawnConfetti(sx, b.y, '#1d4ed8');
          shards.splice(Math.max(i, j), 1);
          shards.splice(Math.min(i, j), 1);
          combo = Math.min(8, combo + 1);
          score += 10 * combo;
          comboPill.classList.remove('hidden');
          comboText.textContent = `CREASE x${combo}`;
          break;
        }
      }
    }

    // Player seal at bottom-right/center
    for (const s of shards) {
      const sx = s.side === 'left'
        ? creaseX + s.offset * (1 - 2 * foldProgress)
        : creaseX + s.offset;
      if (Math.abs(sx - creaseX) < 120 && Math.abs(s.y - playerY) < 16 && s.side === 'right' && foldProgress < 0.25) {
        // Right-side uncancelled shard hits bottom baseline
      }
      if (s.y >= height - 24) {
        endGame();
        break;
      }
    }

    scoreEl.textContent = Math.floor(score);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  render();
  requestAnimationFrame(loop);
}

function render() {
  const creaseX = width / 2;
  ctx.fillStyle = '#f3ede2';
  ctx.fillRect(0, 0, width, height);

  // Folded left page overlay
  const leftScale = 1 - 2 * foldProgress;
  if (foldProgress > 0.02) {
    ctx.save();
    ctx.fillStyle = `rgba(218, 207, 188, ${0.42 * foldProgress})`;
    ctx.fillRect(creaseX, 0, creaseX, height);
    ctx.restore();
  }

  // Center crease line
  ctx.save();
  ctx.strokeStyle = 'rgba(181, 49, 39, 0.45)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(creaseX, 0);
  ctx.lineTo(creaseX, height);
  ctx.stroke();
  ctx.restore();

  // Baseline danger line
  ctx.fillStyle = 'rgba(27, 25, 23, 0.14)';
  ctx.fillRect(0, height - 24, width, 2);

  // Shards
  for (const s of shards) {
    const sx = s.side === 'left' ? creaseX + s.offset * leftScale : creaseX + s.offset;
    ctx.save();
    ctx.translate(sx, s.y);
    ctx.fillStyle = s.kind === 'crimson' ? '#b53127' : '#1d4ed8';
    ctx.beginPath();
    ctx.moveTo(0, -s.r);
    ctx.lineTo(s.r, 0);
    ctx.lineTo(0, s.r);
    ctx.lineTo(-s.r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Particles
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

requestAnimationFrame(loop);
