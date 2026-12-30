const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

const stageEl = document.getElementById('stage');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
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
const overStage = document.getElementById('over-stage');
const overScore = document.getElementById('over-score');
const overBest = document.getElementById('over-best');

const BEST_KEY = 'tanrix_orbit_pin_best';
const W = 420;
const H = 580;
const CX = W / 2;
const CY = 212;
const CORE_R = 64;
const PIN_LEN = 56;
const LAUNCH_Y = 502;
const HIT_ANGULAR_THRESH = 0.21;

// HiDPI crisp canvas setup
function resizeHiDPI() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeHiDPI();
window.addEventListener('resize', resizeHiDPI);

// Subtle background starfield
const dust = Array.from({ length: 36 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  r: 0.6 + Math.random() * 1.1,
  a: 0.08 + Math.random() * 0.18,
  sp: 0.005 + Math.random() * 0.015,
}));

let stage = 1;
let score = 0;
let best = Number(localStorage.getItem(BEST_KEY) || 0);
let muted = false;
let audioCtx = null;

let coreAngle = 0;
let outerRingAngle = 0;
let coreSpeed = 0.025;
let stageTime = 0;
let totalPinsForStage = 6;
let pinsLeft = 6;
let stuckPins = []; // { angle, preplanted, pop }
let gems = []; // { angle, collected }
let flyingPin = null; // { y, vy, bounced, vx, rot, trail }
let particles = [];
let shockwaves = []; // { r, maxR, alpha, color }
let popups = [];
let shake = 0;
let coreScale = 1;
let stageClearing = false;
let gameOver = false;
let paused = false;

function playTone(freq, duration = 0.08, type = 'sine', vol = 0.08) {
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

function normAngle(a) {
  const tau = Math.PI * 2;
  return ((a % tau) + tau) % tau;
}

function angleDiff(a, b) {
  const d = Math.abs(normAngle(a) - normAngle(b));
  return Math.min(d, Math.PI * 2 - d);
}

function syncHUD() {
  stageEl.textContent = String(stage).padStart(2, '0');
  scoreEl.textContent = String(score);
  if (score > best) {
    best = score;
    localStorage.setItem(BEST_KEY, String(best));
  }
  bestEl.textContent = String(best);
  hintEl.classList.toggle('faded', stage > 1 || score > 0);
}

function setupStage(num) {
  stage = num;
  stageTime = 0;
  stageClearing = false;
  flyingPin = null;
  coreScale = 1;

  const isBoss = stage % 5 === 0;
  totalPinsForStage = Math.min(14, 5 + Math.floor(stage * 0.85));
  pinsLeft = totalPinsForStage;
  coreSpeed = (0.022 + Math.min(0.032, stage * 0.0028)) * (stage % 2 === 0 ? -1 : 1);

  stuckPins = [];
  const preCount = Math.min(4, Math.floor((stage - 1) / 2));
  for (let i = 0; i < preCount; i++) {
    const a = (Math.PI * 2 * i) / preCount + Math.random() * 0.3;
    stuckPins.push({ angle: normAngle(a), preplanted: true, pop: 1 });
  }

  gems = [];
  const gemCount = isBoss ? 3 : (stage >= 2 ? 2 : 1);
  for (let i = 0; i < gemCount; i++) {
    let a = Math.random() * Math.PI * 2;
    let tries = 0;
    while (tries < 15 && stuckPins.some((p) => angleDiff(p.angle, a) < 0.35)) {
      a = Math.random() * Math.PI * 2;
      tries++;
    }
    gems.push({ angle: normAngle(a), collected: false });
  }

  shockwaves.push({ r: CORE_R * 0.7, maxR: CORE_R + 75, alpha: 0.5, color: isBoss ? '#f43f5e' : '#818cf8' });
  syncHUD();
}

function setPaused(next) {
  if (gameOver) return;
  paused = next;
  pauseOverlay.classList.toggle('hidden', !paused);
}

function startGame() {
  score = 0;
  gameOver = false;
  paused = false;
  particles = [];
  shockwaves = [];
  popups = [];
  pauseOverlay.classList.add('hidden');
  overOverlay.classList.add('hidden');
  setupStage(1);
}

function spawnParticles(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const sp = 1.8 + Math.random() * 4.5;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 1.8 + Math.random() * 2.5,
      color,
      life: 1,
    });
  }
}

function firePin() {
  if (paused || gameOver || stageClearing || flyingPin || pinsLeft <= 0) return;
  flyingPin = { x: CX, y: LAUNCH_Y, vy: -30, bounced: false, vx: 0, rot: 0, trail: [] };
  playTone(340, 0.05, 'sine', 0.06);
}

function step() {
  if (paused) return;
  if (shake > 0) shake *= 0.82;
  if (shake < 0.2) shake = 0;

  if (gameOver) {
    if (flyingPin && flyingPin.bounced) {
      flyingPin.x += flyingPin.vx;
      flyingPin.y += flyingPin.vy;
      flyingPin.vy += 0.6;
      flyingPin.rot += 0.25;
    }
    return;
  }

  stageTime += 1 / 60;
  outerRingAngle = normAngle(outerRingAngle - 0.004);
  if (coreScale > 1) coreScale = Math.max(1, coreScale - 0.018);

  for (const p of stuckPins) {
    if (p.pop < 1) p.pop = Math.min(1, p.pop + 0.14);
  }

  let speedMul = 1;
  if (stage % 5 === 0) {
    speedMul = Math.sin(stageTime * 1.45) * 1.55;
  } else if (stage >= 3) {
    speedMul = 0.75 + 0.55 * Math.sin(stageTime * 2.1);
  }
  coreAngle = normAngle(coreAngle + coreSpeed * speedMul);

  if (flyingPin) {
    if (!flyingPin.bounced) {
      flyingPin.trail.push(flyingPin.y);
      if (flyingPin.trail.length > 5) flyingPin.trail.shift();
      flyingPin.y += flyingPin.vy;

      const impactY = CY + CORE_R + PIN_LEN;
      if (flyingPin.y <= impactY) {
        const hitLocalAngle = normAngle(Math.PI / 2 - coreAngle);
        const collided = stuckPins.some((p) => angleDiff(p.angle, hitLocalAngle) < HIT_ANGULAR_THRESH);

        if (collided) {
          flyingPin.bounced = true;
          flyingPin.vx = (Math.random() > 0.5 ? 1 : -1) * 7;
          flyingPin.vy = 10;
          shake = 11;
          gameOver = true;
          playTone(140, 0.3, 'sawtooth', 0.12);
          spawnParticles(CX, CY + CORE_R + PIN_LEN * 0.5, '#fb7185', 20);
          shockwaves.push({ r: CORE_R, maxR: CORE_R + 95, alpha: 0.7, color: '#f43f5e' });
          setTimeout(() => {
            overStage.textContent = String(stage);
            overScore.textContent = String(score);
            overBest.textContent = String(best);
            overOverlay.classList.remove('hidden');
          }, 420);
        } else {
          stuckPins.push({ angle: hitLocalAngle, preplanted: false, pop: 0.4 });
          pinsLeft--;
          score += 1;
          coreScale = 1.07;
          shake = 3.2;
          flyingPin = null;

          shockwaves.push({ r: CORE_R, maxR: CORE_R + 48, alpha: 0.42, color: '#38bdf8' });

          for (const g of gems) {
            if (!g.collected && angleDiff(g.angle, hitLocalAngle) < 0.24) {
              g.collected = true;
              score += 5;
              popups.push({ x: CX, y: CY + CORE_R + 28, text: '+5 GEM', color: '#fbbf24', life: 1 });
              spawnParticles(CX, CY + CORE_R, '#fbbf24', 16);
              playTone(880, 0.14, 'triangle', 0.11);
            }
          }

          spawnParticles(CX, CY + CORE_R, '#38bdf8', 8);
          playTone(460 + (14 - pinsLeft) * 25, 0.08, 'triangle', 0.08);
          syncHUD();

          if (pinsLeft === 0) {
            stageClearing = true;
            score += stage * 3;
            syncHUD();
            spawnParticles(CX, CY, '#a855f7', 30);
            shockwaves.push({ r: CORE_R, maxR: CORE_R + 130, alpha: 0.8, color: '#c084fc' });
            playTone(720, 0.22, 'triangle', 0.12);
            setTimeout(() => {
              if (!gameOver) setupStage(stage + 1);
            }, 520);
          }
        }
      }
    } else {
      flyingPin.x = (flyingPin.x || CX) + flyingPin.vx;
      flyingPin.y += flyingPin.vy;
      flyingPin.vy += 0.6;
      flyingPin.rot += 0.25;
    }
  }
}

function drawMachinedPin(x1, y1, x2, y2, palette) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const angle = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(angle);

  // Tapered metallic shaft
  const grad = ctx.createLinearGradient(0, -3, 0, 3);
  grad.addColorStop(0, palette.hi);
  grad.addColorStop(0.5, palette.mid);
  grad.addColorStop(1, palette.lo);
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(0, -1.2);
  ctx.lineTo(len - 8, -2.5);
  ctx.lineTo(len - 8, 2.5);
  ctx.lineTo(0, 1.2);
  ctx.closePath();
  ctx.fill();

  // Pommel head (3D satin-gloss sphere)
  const headGrad = ctx.createRadialGradient(len - 2.2, -2.2, 1, len, 0, 7.5);
  headGrad.addColorStop(0, '#ffffff');
  headGrad.addColorStop(0.28, palette.hi);
  headGrad.addColorStop(0.75, palette.head);
  headGrad.addColorStop(1, palette.lo);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(len, 0, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // Crisp satin rim
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(len, 0, 6.8, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

const PIN_PALETTES = {
  player: { hi: '#bae6fd', mid: '#38bdf8', lo: '#0284c7', head: '#0ea5e9' },
  pre: { hi: '#cbd5e1', mid: '#64748b', lo: '#334155', head: '#475569' },
  active: { hi: '#fecdd3', mid: '#f43f5e', lo: '#be123c', head: '#f43f5e' },
};

function drawGem(gx, gy, worldA) {
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(worldA + Math.PI / 2);

  // Outer glow
  ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
  ctx.beginPath();
  ctx.arc(0, 0, 12, 0, Math.PI * 2);
  ctx.fill();

  // Faceted diamond
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 8);
  ctx.lineTo(-7, 0);
  ctx.closePath();
  ctx.fill();

  // Dark right facet
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(7, 0);
  ctx.lineTo(0, 8);
  ctx.closePath();
  ctx.fill();

  // Inner bright facet
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.moveTo(0, -4.5);
  ctx.lineTo(3.5, 0);
  ctx.lineTo(0, 4.5);
  ctx.lineTo(-3.5, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function draw() {
  step();
  ctx.clearRect(0, 0, W, H);

  // Subtle ambient background vignette & dust
  const bgGrad = ctx.createRadialGradient(CX, CY, 20, CX, CY, 340);
  bgGrad.addColorStop(0, stage % 5 === 0 ? 'rgba(225, 29, 72, 0.11)' : 'rgba(79, 70, 229, 0.11)');
  bgGrad.addColorStop(1, 'rgba(13, 16, 25, 0)');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  for (const d of dust) {
    const pulse = 0.6 + 0.4 * Math.sin(stageTime * 2 + d.x);
    ctx.fillStyle = `rgba(226, 232, 240, ${d.a * pulse})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  if (shake > 0) {
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
  }

  // Outer astrolabe orbital rings
  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(outerRingAngle);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, CORE_R + PIN_LEN + 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Degree ticks
  for (let i = 0; i < 24; i++) {
    const a = (Math.PI * 2 * i) / 24;
    const r1 = CORE_R + PIN_LEN + 14;
    const r2 = r1 + (i % 6 === 0 ? 6 : 3);
    ctx.strokeStyle = i % 6 === 0 ? 'rgba(148, 163, 184, 0.28)' : 'rgba(148, 163, 184, 0.12)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle launch guide line
  if (!gameOver && !stageClearing) {
    const guideGrad = ctx.createLinearGradient(CX, LAUNCH_Y - PIN_LEN - 10, CX, CY + CORE_R + PIN_LEN + 8);
    guideGrad.addColorStop(0, 'rgba(244, 63, 94, 0.22)');
    guideGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
    ctx.strokeStyle = guideGrad;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.moveTo(CX, LAUNCH_Y - PIN_LEN - 10);
    ctx.lineTo(CX, CY + CORE_R + PIN_LEN + 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Shockwaves
  shockwaves = shockwaves.filter((s) => s.alpha > 0.02);
  for (const s of shockwaves) {
    s.r += (s.maxR - s.r) * 0.14;
    s.alpha *= 0.88;
    ctx.strokeStyle = s.color;
    ctx.globalAlpha = s.alpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(CX, CY, s.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // Stuck pins
  for (const p of stuckPins) {
    const worldA = p.angle + coreAngle;
    const len = PIN_LEN * p.pop;
    const x1 = CX + Math.cos(worldA) * (CORE_R * coreScale - 2);
    const y1 = CY + Math.sin(worldA) * (CORE_R * coreScale - 2);
    const x2 = CX + Math.cos(worldA) * (CORE_R * coreScale + len);
    const y2 = CY + Math.sin(worldA) * (CORE_R * coreScale + len);
    drawMachinedPin(x1, y1, x2, y2, p.preplanted ? PIN_PALETTES.pre : PIN_PALETTES.player);
  }

  // Gems
  for (const g of gems) {
    if (g.collected) continue;
    const worldA = g.angle + coreAngle;
    const gx = CX + Math.cos(worldA) * (CORE_R * coreScale + 10);
    const gy = CY + Math.sin(worldA) * (CORE_R * coreScale + 10);
    drawGem(gx, gy, worldA);
  }

  // Precision Core (Shiny-Matte Satin Anodized Disc)
  const isBoss = stage % 5 === 0;
  const r = CORE_R * coreScale;

  // Soft 3D elevation shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#090b10';
  ctx.beginPath();
  ctx.arc(CX, CY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer satin-anodized bezel
  const rimGrad = ctx.createLinearGradient(CX - r, CY - r, CX + r, CY + r);
  if (isBoss) {
    rimGrad.addColorStop(0, '#fda4af');
    rimGrad.addColorStop(0.25, '#f43f5e');
    rimGrad.addColorStop(0.7, '#9f1239');
    rimGrad.addColorStop(1, '#4c0519');
  } else {
    rimGrad.addColorStop(0, '#c7d2fe');
    rimGrad.addColorStop(0.25, '#6366f1');
    rimGrad.addColorStop(0.7, '#3730a3');
    rimGrad.addColorStop(1, '#1e1b4b');
  }
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(CX, CY, r, 0, Math.PI * 2);
  ctx.fill();

  // Crisp top-left specular chamfer
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(CX, CY, r - 0.8, Math.PI * 0.85, Math.PI * 1.65);
  ctx.stroke();

  // Recessed matte-velvet inner dial
  const dialGrad = ctx.createRadialGradient(CX - r * 0.3, CY - r * 0.3, 4, CX, CY, r * 0.84);
  dialGrad.addColorStop(0, isBoss ? '#33121e' : '#232645');
  dialGrad.addColorStop(0.65, '#121523');
  dialGrad.addColorStop(1, '#090b12');
  ctx.fillStyle = dialGrad;
  ctx.beginPath();
  ctx.arc(CX, CY, r * 0.83, 0, Math.PI * 2);
  ctx.fill();

  // Diagonal glossy sheen sweep across inner dial
  ctx.save();
  ctx.beginPath();
  ctx.arc(CX, CY, r * 0.83, 0, Math.PI * 2);
  ctx.clip();
  const sheenGrad = ctx.createLinearGradient(CX - r, CY - r, CX + r * 0.4, CY + r * 0.4);
  sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  sheenGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.03)');
  sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(CX - r, CY - r, r * 2, r * 2);
  ctx.restore();

  // Rotating inner crosshair marks on core
  ctx.save();
  ctx.translate(CX, CY);
  ctx.rotate(coreAngle);
  ctx.strokeStyle = isBoss ? 'rgba(251, 113, 133, 0.25)' : 'rgba(129, 140, 248, 0.25)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) {
    const a = (Math.PI / 2) * i;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r * 0.56), Math.sin(a) * (r * 0.56));
    ctx.lineTo(Math.cos(a) * (r * 0.78), Math.sin(a) * (r * 0.78));
    ctx.stroke();
  }
  ctx.restore();

  // Stage progress arc
  const progress = 1 - pinsLeft / totalPinsForStage;
  if (progress > 0) {
    ctx.strokeStyle = isBoss ? '#fb7185' : '#38bdf8';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(CX, CY, r * 0.83, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
  }

  // Remaining count
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 28px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(pinsLeft), CX, CY + (isBoss ? 5 : 1));

  if (isBoss) {
    ctx.fillStyle = '#fda4af';
    ctx.font = '800 9px "JetBrains Mono", monospace';
    ctx.fillText('BOSS', CX, CY - 20);
  }

  // Flying / ready pin
  if (flyingPin) {
    if (!flyingPin.bounced) {
      // Motion trail
      for (let i = 0; i < flyingPin.trail.length; i++) {
        const ty = flyingPin.trail[i];
        ctx.strokeStyle = `rgba(244, 63, 94, ${(i + 1) * 0.08})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(CX, ty - PIN_LEN);
        ctx.lineTo(CX, ty);
        ctx.stroke();
      }
      drawMachinedPin(CX, flyingPin.y - PIN_LEN, CX, flyingPin.y, PIN_PALETTES.active);
    } else {
      ctx.save();
      ctx.translate(flyingPin.x, flyingPin.y);
      ctx.rotate(flyingPin.rot);
      drawMachinedPin(0, -PIN_LEN / 2, 0, PIN_LEN / 2, PIN_PALETTES.active);
      ctx.restore();
    }
  } else if (pinsLeft > 0 && !stageClearing && !gameOver) {
    drawMachinedPin(CX, LAUNCH_Y - PIN_LEN, CX, LAUNCH_Y, PIN_PALETTES.active);
  }

  // Remaining pin pips
  const maxDots = Math.min(pinsLeft, 14);
  for (let i = 0; i < maxDots; i++) {
    ctx.fillStyle = i === 0 ? '#f43f5e' : 'rgba(238, 242, 249, 0.2)';
    ctx.beginPath();
    ctx.arc(CX + (i - (maxDots - 1) / 2) * 12, LAUNCH_Y + 32, i === 0 ? 3.8 : 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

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

  // Popups
  popups = popups.filter((p) => p.life > 0);
  for (const p of popups) {
    p.y -= 1;
    p.life -= 0.025;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.font = '800 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
  requestAnimationFrame(draw);
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  firePin();
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    setPaused(!paused);
    return;
  }
  if ((e.code === 'Space' || e.code === 'ArrowUp') && !paused) {
    e.preventDefault();
    firePin();
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !gameOver) setPaused(true);
});

btnPause.addEventListener('click', () => setPaused(true));
btnResume.addEventListener('click', () => setPaused(false));
btnPauseRestart.addEventListener('click', startGame);

btnSound.addEventListener('click', () => {
  muted = !muted;
  iconSoundOn.classList.toggle('hidden', muted);
  iconSoundOff.classList.toggle('hidden', !muted);
});
btnRestart.addEventListener('click', startGame);
btnAgain.addEventListener('click', startGame);

startGame();
requestAnimationFrame(draw);
