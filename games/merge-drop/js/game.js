const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const nextDotEl = document.getElementById('next-dot');
const hintEl = document.getElementById('hint');
const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');
const btnPause = document.getElementById('btn-pause');
const pauseOverlay = document.getElementById('pause-overlay');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnRestart = document.getElementById('btn-restart');
const btnAgain = document.getElementById('btn-again');
const overOverlay = document.getElementById('over-overlay');
const overScore = document.getElementById('over-score');
const overBest = document.getElementById('over-best');
const overMax = document.getElementById('over-max');

const BEST_KEY = 'tanrix_merge_drop_best';
const W = 420;
const H = 580;
const WALL = 14;
const FLOOR = H - 14;
const DANGER_Y = 96;
const DROP_Y = 48;

function resizeHiDPI() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeHiDPI();
window.addEventListener('resize', resizeHiDPI);

const TIERS = [
  { val: 2, r: 17, hi: '#bae6fd', color: '#38bdf8', lo: '#0284c7', text: '#082f49', pts: 2 },
  { val: 4, r: 22, hi: '#bbf7d0', color: '#22c55e', lo: '#15803d', text: '#052e16', pts: 4 },
  { val: 8, r: 28, hi: '#fef08a', color: '#eab308', lo: '#a16207', text: '#422006', pts: 8 },
  { val: 16, r: 34, hi: '#fed7aa', color: '#f97316', lo: '#c2410c', text: '#431407', pts: 16 },
  { val: 32, r: 41, hi: '#fecaca', color: '#ef4444', lo: '#b91c1c', text: '#ffffff', pts: 32 },
  { val: 64, r: 48, hi: '#fbcfe8', color: '#ec4899', lo: '#be185d', text: '#ffffff', pts: 64 },
  { val: 128, r: 56, hi: '#e9d5ff', color: '#a855f7', lo: '#7e22ce', text: '#ffffff', pts: 128 },
  { val: 256, r: 65, hi: '#c7d2fe', color: '#6366f1', lo: '#4338ca', text: '#ffffff', pts: 256 },
  { val: 512, r: 74, hi: '#99f6e4', color: '#14b8a6', lo: '#0f766e', text: '#042f2e', pts: 512 },
  { val: 1024, r: 84, hi: '#fde68a', color: '#f59e0b', lo: '#b45309', text: '#1c1917', pts: 1024 },
  { val: 2048, r: 95, hi: '#fef9c3', color: '#fde047', lo: '#ca8a04', text: '#1c1917', pts: 2048 },
];

let orbs = [];
let particles = [];
let shockwaves = [];
let popups = [];
let score = 0;
let maxVal = 2;
let best = Number(localStorage.getItem(BEST_KEY) || 0);
let aimX = W / 2;
let currentTier = 0;
let nextTier = 1;
let canDrop = true;
let gameOver = false;
let paused = false;
let dangerTimer = 0;
let combo = 0;
let lastMergeTime = 0;
let muted = false;
let audioCtx = null;
let keys = { left: false, right: false };

function playTone(freq, duration = 0.09, type = 'sine', vol = 0.08) {
  if (muted) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch { /* ignore */ }
}

function randomSpawnTier() {
  const r = Math.random();
  if (r < 0.45) return 0;
  if (r < 0.78) return 1;
  if (r < 0.94) return 2;
  return 3;
}

function clampAim(x, tier) {
  const r = TIERS[tier].r;
  return Math.max(WALL + r + 2, Math.min(W - WALL - r - 2, x));
}

function syncHUD() {
  scoreEl.textContent = String(score);
  if (score > best) {
    best = score;
    localStorage.setItem(BEST_KEY, String(best));
  }
  bestEl.textContent = String(best);
  const nt = TIERS[nextTier];
  nextDotEl.textContent = String(nt.val);
  nextDotEl.style.background = `radial-gradient(circle at 32% 30%, ${nt.hi}, ${nt.color} 60%, ${nt.lo} 100%)`;
  nextDotEl.style.color = nt.text;
  hintEl.classList.toggle('faded', score > 0);
}

function setPaused(next) {
  if (gameOver) return;
  paused = next;
  pauseOverlay.classList.toggle('hidden', !paused);
}

function startGame() {
  orbs = [];
  particles = [];
  shockwaves = [];
  popups = [];
  score = 0;
  maxVal = 2;
  combo = 0;
  dangerTimer = 0;
  gameOver = false;
  paused = false;
  canDrop = true;
  currentTier = randomSpawnTier();
  nextTier = randomSpawnTier();
  aimX = W / 2;
  pauseOverlay.classList.add('hidden');
  overOverlay.classList.add('hidden');
  syncHUD();
}

function spawnParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const sp = 1.6 + Math.random() * 4.2;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 2 + Math.random() * 2.5,
      color,
      life: 1,
    });
  }
}

function dropOrb() {
  if (paused || !canDrop || gameOver) return;
  const t = TIERS[currentTier];
  const x = clampAim(aimX, currentTier);
  maxVal = Math.max(maxVal, t.val);
  orbs.push({
    x,
    y: DROP_Y,
    vx: (Math.random() - 0.5) * 0.3,
    vy: 1.5,
    r: t.r,
    tier: currentTier,
    age: 0,
    scale: 1,
  });
  playTone(220 + currentTier * 30, 0.06, 'sine', 0.06);
  currentTier = nextTier;
  nextTier = randomSpawnTier();
  aimX = clampAim(aimX, currentTier);
  syncHUD();
  canDrop = false;
  setTimeout(() => {
    canDrop = true;
  }, 340);
}

function stepPhysics() {
  if (paused || gameOver) return;

  if (keys.left) aimX = clampAim(aimX - 5, currentTier);
  if (keys.right) aimX = clampAim(aimX + 5, currentTier);

  const SUBSTEPS = 5;
  const dt = 1 / SUBSTEPS;
  const gravity = 0.42;

  for (let s = 0; s < SUBSTEPS; s++) {
    for (const o of orbs) {
      o.vy += gravity * dt;
      o.vx *= 0.997;
      o.vy *= 0.997;
      o.x += o.vx * dt;
      o.y += o.vy * dt;

      if (o.x - o.r < WALL) {
        o.x = WALL + o.r;
        o.vx = Math.abs(o.vx) * 0.35;
      } else if (o.x + o.r > W - WALL) {
        o.x = W - WALL - o.r;
        o.vx = -Math.abs(o.vx) * 0.35;
      }
      if (o.y + o.r > FLOOR) {
        o.y = FLOOR - o.r;
        o.vy = -Math.abs(o.vy) * 0.25;
        o.vx *= 0.92;
      }
    }

    const toRemove = new Set();
    const toAdd = [];

    for (let i = 0; i < orbs.length; i++) {
      if (toRemove.has(i)) continue;
      const a = orbs[i];
      for (let j = i + 1; j < orbs.length; j++) {
        if (toRemove.has(j)) continue;
        const b = orbs[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.r + b.r;
        const distSq = dx * dx + dy * dy;
        if (distSq >= minDist * minDist) continue;

        if (a.tier === b.tier) {
          toRemove.add(i);
          toRemove.add(j);
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const now = performance.now();
          combo = now - lastMergeTime < 1200 ? combo + 1 : 1;
          lastMergeTime = now;

          if (a.tier < TIERS.length - 1) {
            const newTier = a.tier + 1;
            const t = TIERS[newTier];
            maxVal = Math.max(maxVal, t.val);
            toAdd.push({
              x: Math.max(WALL + t.r, Math.min(W - WALL - t.r, mx)),
              y: Math.min(FLOOR - t.r, my),
              vx: (a.vx + b.vx) * 0.3,
              vy: -1.8,
              r: t.r,
              tier: newTier,
              age: 20,
              scale: 0.72,
            });
            const gained = t.pts * combo;
            score += gained;
            popups.push({
              x: mx,
              y: my,
              text: combo > 1 ? `+${gained} ×${combo}` : `+${gained}`,
              color: t.hi,
              life: 1,
            });
            shockwaves.push({ x: mx, y: my, r: t.r * 0.6, maxR: t.r * 2.1, alpha: 0.55, color: t.color });
            spawnParticles(mx, my, t.color, 12);
            playTone(320 + newTier * 55, 0.12, 'triangle', 0.1);
          } else {
            const gained = 4096 * combo;
            score += gained;
            popups.push({ x: mx, y: my, text: `2048 CLEAR! +${gained}`, color: '#fef08a', life: 1.4 });
            shockwaves.push({ x: mx, y: my, r: 50, maxR: 180, alpha: 0.8, color: '#fde047' });
            spawnParticles(mx, my, '#fde047', 24);
            playTone(880, 0.25, 'triangle', 0.14);
          }
          syncHUD();
          break;
        }

        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;
        const m1 = a.r * a.r;
        const m2 = b.r * b.r;
        const totalM = m1 + m2;

        a.x -= nx * overlap * (m2 / totalM);
        a.y -= ny * overlap * (m2 / totalM);
        b.x += nx * overlap * (m1 / totalM);
        b.y += ny * overlap * (m1 / totalM);

        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const velAlongNormal = rvx * nx + rvy * ny;
        if (velAlongNormal < 0) {
          const restitution = 0.22;
          const jImpulse = (-(1 + restitution) * velAlongNormal) / (1 / m1 + 1 / m2);
          a.vx -= (jImpulse / m1) * nx;
          a.vy -= (jImpulse / m1) * ny;
          b.vx += (jImpulse / m2) * nx;
          b.vy += (jImpulse / m2) * ny;
        }
      }
    }

    if (toRemove.size > 0) {
      orbs = orbs.filter((_, idx) => !toRemove.has(idx));
      orbs.push(...toAdd);
    }
  }

  let anyAbove = false;
  for (const o of orbs) {
    o.age++;
    if (o.scale < 1) o.scale = Math.min(1, o.scale + 0.08);
    if (o.age > 55 && o.y - o.r < DANGER_Y) {
      anyAbove = true;
    }
  }

  if (anyAbove) {
    dangerTimer += 1 / 60;
    if (dangerTimer > 2.0) {
      gameOver = true;
      playTone(170, 0.3, 'sawtooth', 0.1);
      overScore.textContent = String(score);
      overBest.textContent = String(best);
      overMax.textContent = String(maxVal);
      overOverlay.classList.remove('hidden');
    }
  } else {
    dangerTimer = Math.max(0, dangerTimer - 0.05);
  }
}

function draw() {
  stepPhysics();
  ctx.clearRect(0, 0, W, H);

  // Subtle ambient vignette
  const bgGrad = ctx.createRadialGradient(W / 2, H * 0.4, 30, W / 2, H * 0.45, 360);
  bgGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
  bgGrad.addColorStop(1, 'rgba(9, 11, 16, 0)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Danger zone glow when active
  if (dangerTimer > 0) {
    const warnGrad = ctx.createLinearGradient(0, 0, 0, DANGER_Y + 12);
    const a = (0.12 + 0.1 * Math.sin(performance.now() * 0.014)) * Math.min(1, dangerTimer * 1.5);
    warnGrad.addColorStop(0, `rgba(244, 63, 94, ${a})`);
    warnGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.fillStyle = warnGrad;
    ctx.fillRect(WALL, 0, W - WALL * 2, DANGER_Y + 12);
  }

  // Danger line
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  const dangerAlpha = dangerTimer > 0 ? 0.55 + 0.45 * Math.sin(performance.now() * 0.015) : 0.22;
  ctx.strokeStyle = `rgba(244, 63, 94, ${dangerAlpha})`;
  ctx.beginPath();
  ctx.moveTo(WALL, DANGER_Y);
  ctx.lineTo(W - WALL, DANGER_Y);
  ctx.stroke();
  ctx.restore();

  // Aim guide & pending orb
  if (canDrop && !gameOver) {
    const t = TIERS[currentTier];
    const x = clampAim(aimX, currentTier);

    const guideGrad = ctx.createLinearGradient(x, DROP_Y + t.r, x, FLOOR);
    guideGrad.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    guideGrad.addColorStop(1, 'rgba(255, 255, 255, 0.02)');
    ctx.save();
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = guideGrad;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, DROP_Y + t.r);
    ctx.lineTo(x, FLOOR);
    ctx.stroke();
    ctx.restore();

    drawOrb(x, DROP_Y, t.r, t);
  }

  // Orbs
  for (const o of orbs) {
    drawOrb(o.x, o.y, o.r * o.scale, TIERS[o.tier]);
  }

  // Machined satin cup walls
  const wallGradL = ctx.createLinearGradient(0, 0, WALL, 0);
  wallGradL.addColorStop(0, '#161b28');
  wallGradL.addColorStop(1, '#222a3d');
  ctx.fillStyle = wallGradL;
  ctx.fillRect(0, 0, WALL, H);

  const wallGradR = ctx.createLinearGradient(W - WALL, 0, W, 0);
  wallGradR.addColorStop(0, '#222a3d');
  wallGradR.addColorStop(1, '#161b28');
  ctx.fillStyle = wallGradR;
  ctx.fillRect(W - WALL, 0, WALL, H);

  const floorGrad = ctx.createLinearGradient(0, FLOOR, 0, H);
  floorGrad.addColorStop(0, '#252e42');
  floorGrad.addColorStop(1, '#121622');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, FLOOR, W, H - FLOOR);

  // Inner specular edge on cup
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(WALL, 0);
  ctx.lineTo(WALL, FLOOR);
  ctx.lineTo(W - WALL, FLOOR);
  ctx.lineTo(W - WALL, 0);
  ctx.stroke();

  // Shockwaves
  shockwaves = shockwaves.filter((s) => s.alpha > 0.02);
  for (const s of shockwaves) {
    s.r += (s.maxR - s.r) * 0.16;
    s.alpha *= 0.87;
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = s.alpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Particles
  particles = particles.filter((p) => p.life > 0);
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.life -= 0.035;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Score popups
  popups = popups.filter((p) => p.life > 0);
  for (const p of popups) {
    p.y -= 1.1;
    p.life -= 0.022;
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.font = '800 14px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  requestAnimationFrame(draw);
}

function drawOrb(x, y, r, tier) {
  ctx.save();

  // Soft elevation shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  // 3D satin-gloss radial body
  const bodyGrad = ctx.createRadialGradient(x - r * 0.32, y - r * 0.32, r * 0.08, x, y, r);
  bodyGrad.addColorStop(0, tier.hi);
  bodyGrad.addColorStop(0.45, tier.color);
  bodyGrad.addColorStop(1, tier.lo);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Glossy top-left sheen sweep
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  const sheen = ctx.createLinearGradient(x - r, y - r, x + r * 0.3, y + r * 0.3);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  sheen.addColorStop(0.45, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();

  // Crisp satin rim chamfer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(x, y, r - 0.7, Math.PI * 0.85, Math.PI * 1.65);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, r - 0.6, 0, Math.PI * 2);
  ctx.stroke();

  // Crisp value label
  ctx.fillStyle = tier.text;
  const fontSize = Math.max(10, Math.round(r * (tier.val >= 1000 ? 0.42 : tier.val >= 100 ? 0.5 : 0.64)));
  ctx.font = `800 ${fontSize}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(tier.val), x, y + 1);
}

function updateAimFromPointer(e) {
  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) / rect.width) * W;
  aimX = clampAim(x, currentTier);
}

canvas.addEventListener('pointermove', (e) => {
  if (!paused) updateAimFromPointer(e);
});
canvas.addEventListener('pointerdown', (e) => {
  if (paused) return;
  updateAimFromPointer(e);
  dropOrb();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    setPaused(!paused);
    return;
  }
  if (paused) return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
  if ((e.code === 'Space' || e.code === 'ArrowDown') && !gameOver) {
    e.preventDefault();
    dropOrb();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !gameOver) setPaused(true);
});

btnPause.addEventListener('click', () => setPaused(true));
btnResume.addEventListener('click', () => setPaused(false));
btnPauseRestart.addEventListener('click', startGame);
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

btnSound.addEventListener('click', () => {
  muted = !muted;
  iconSoundOn.classList.toggle('hidden', muted);
  iconSoundOff.classList.toggle('hidden', !muted);
});
btnRestart.addEventListener('click', startGame);
btnAgain.addEventListener('click', startGame);

startGame();
requestAnimationFrame(draw);
