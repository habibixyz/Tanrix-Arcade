import {
  BOARD_SIZE,
  FRAME_PAD,
  POCKET_R,
  STRIKER_R,
  POCKETS,
  createInitialCoins,
  stepPhysics,
} from './physics.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const slider = document.getElementById('striker-slider');
const turnHint = document.getElementById('turn-hint');
const p1Pill = document.getElementById('p1-pill');
const p2Pill = document.getElementById('p2-pill');
const p1Label = document.getElementById('p1-label');
const p2Label = document.getElementById('p2-label');
const p1ScoreEl = document.getElementById('p1-score');
const p2ScoreEl = document.getElementById('p2-score');
const btnMode = document.getElementById('btn-mode');
const winOverlay = document.getElementById('win-overlay');
const winTitle = document.getElementById('win-title');
const winSub = document.getElementById('win-sub');
const btnAgain = document.getElementById('btn-again');

let vsAI = true;
let coins = [];
let striker = null;
let turn = 1; // 1 (white, bottom) | 2 (black, top)
let phase = 'aim'; // 'aim' | 'shoot' | 'ai' | 'over'
let scores = { 1: 0, 2: 0 };
let pocketedThisTurn = [];
let dragging = false;
let dragPos = null;

function baselineY(player) {
  return player === 1 ? BOARD_SIZE - FRAME_PAD - 56 : FRAME_PAD + 56;
}

function resetStriker() {
  const minX = FRAME_PAD + 80;
  const maxX = BOARD_SIZE - FRAME_PAD - 80;
  const t = Number(slider.value) / 100;
  striker = {
    id: 'striker',
    kind: 'striker',
    x: minX + (maxX - minX) * t,
    y: baselineY(turn),
    vx: 0,
    vy: 0,
    r: STRIKER_R,
    pocketed: false,
  };
}

function startMatch() {
  coins = createInitialCoins();
  scores = { 1: 0, 2: 0 };
  turn = 1;
  phase = 'aim';
  pocketedThisTurn = [];
  winOverlay.classList.add('hidden');
  slider.value = '50';
  resetStriker();
  syncUI();
}

function syncUI() {
  p1Label.textContent = vsAI ? 'YOU' : 'P1';
  p2Label.textContent = vsAI ? 'BOT' : 'P2';
  p1ScoreEl.textContent = scores[1];
  p2ScoreEl.textContent = scores[2];
  p1Pill.classList.toggle('active', turn === 1);
  p2Pill.classList.toggle('active', turn === 2);
  btnMode.textContent = vsAI ? 'vs AI' : '2P Local';

  if (phase === 'ai') turnHint.textContent = 'Bot is aiming...';
  else if (phase === 'shoot') turnHint.textContent = 'Coins in motion...';
  else turnHint.textContent = `${turn === 1 ? p1Label.textContent : p2Label.textContent}: drag back from striker to flick`;
}

slider.addEventListener('input', () => {
  if (phase === 'aim' && striker) {
    const minX = FRAME_PAD + 80;
    const maxX = BOARD_SIZE - FRAME_PAD - 80;
    striker.x = minX + (maxX - minX) * (Number(slider.value) / 100);
  }
});

btnMode.addEventListener('click', () => {
  vsAI = !vsAI;
  startMatch();
});
btnAgain.addEventListener('click', startMatch);

function toBoardCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * BOARD_SIZE,
    y: ((e.clientY - rect.top) / rect.height) * BOARD_SIZE,
  };
}

canvas.addEventListener('pointerdown', (e) => {
  if (phase !== 'aim') return;
  const pt = toBoardCoords(e);
  if (Math.hypot(pt.x - striker.x, pt.y - striker.y) <= 56) {
    dragging = true;
    dragPos = pt;
  }
});

window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  dragPos = toBoardCoords(e);
});

window.addEventListener('pointerup', () => {
  if (!dragging) return;
  dragging = false;
  if (!dragPos) return;
  const dx = striker.x - dragPos.x;
  const dy = striker.y - dragPos.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 14) {
    const power = Math.min(26, dist * 0.21);
    striker.vx = (dx / dist) * power;
    striker.vy = (dy / dist) * power;
    pocketedThisTurn = [];
    phase = 'shoot';
    syncUI();
  }
  dragPos = null;
});

function runAITurn() {
  const targets = coins.filter((c) => !c.pocketed && (c.kind === 'black' || c.kind === 'queen'));
  const target = targets[Math.floor(Math.random() * targets.length)] || coins.find((c) => !c.pocketed);
  if (!target) return;

  // Aim toward target with slight random jitter
  const minX = FRAME_PAD + 85;
  const maxX = BOARD_SIZE - FRAME_PAD - 85;
  striker.x = Math.max(minX, Math.min(maxX, target.x + (Math.random() - 0.5) * 60));
  striker.y = baselineY(2);

  const dx = target.x - striker.x;
  const dy = target.y - striker.y;
  const dist = Math.hypot(dx, dy) || 1;
  const power = 16 + Math.random() * 7;
  striker.vx = (dx / dist) * power;
  striker.vy = (dy / dist) * power;
  pocketedThisTurn = [];
  phase = 'shoot';
  syncUI();
}

function finishTurn() {
  const myKind = turn === 1 ? 'white' : 'black';
  const scoredMine = pocketedThisTurn.some((c) => c.kind === myKind || c.kind === 'queen');

  const whiteLeft = coins.filter((c) => !c.pocketed && c.kind === 'white').length;
  const blackLeft = coins.filter((c) => !c.pocketed && c.kind === 'black').length;

  if (whiteLeft === 0 || blackLeft === 0) {
    phase = 'over';
    const winner = whiteLeft === 0 ? 1 : 2;
    winTitle.textContent = winner === 1 ? `${p1Label.textContent} Wins!` : `${p2Label.textContent} Wins!`;
    winSub.textContent = `Final Score: ${scores[1]} – ${scores[2]}`;
    winOverlay.classList.remove('hidden');
    return;
  }

  if (!scoredMine || striker.pocketed) {
    turn = turn === 1 ? 2 : 1;
  }

  resetStriker();
  if (vsAI && turn === 2) {
    phase = 'ai';
    syncUI();
    setTimeout(runAITurn, 650);
  } else {
    phase = 'aim';
    syncUI();
  }
}

function step() {
  if (phase === 'shoot') {
    const bodies = [...coins, striker];
    const res = stepPhysics(bodies);
    for (const p of res.pocketed) {
      pocketedThisTurn.push(p);
      if (p.kind === 'white') scores[1] += 1;
      else if (p.kind === 'black') scores[2] += 1;
      else if (p.kind === 'queen') scores[turn] += 3;
      syncUI();
    }
    if (!res.moving) {
      finishTurn();
    }
  }

  render();
  requestAnimationFrame(step);
}

function render() {
  // Outer wooden frame
  ctx.fillStyle = '#5c3a21';
  ctx.fillRect(0, 0, BOARD_SIZE, BOARD_SIZE);

  // Inner playing surface
  ctx.fillStyle = '#f2e2c4';
  ctx.fillRect(FRAME_PAD, FRAME_PAD, BOARD_SIZE - FRAME_PAD * 2, BOARD_SIZE - FRAME_PAD * 2);

  // Center rose
  const cx = BOARD_SIZE / 2;
  const cy = BOARD_SIZE / 2;
  ctx.strokeStyle = 'rgba(181, 49, 39, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.stroke();

  // Baselines
  ctx.strokeStyle = 'rgba(40, 26, 16, 0.45)';
  ctx.lineWidth = 2;
  for (const py of [baselineY(1), baselineY(2)]) {
    ctx.beginPath();
    ctx.moveTo(FRAME_PAD + 70, py);
    ctx.lineTo(BOARD_SIZE - FRAME_PAD - 70, py);
    ctx.stroke();
  }

  // Pockets
  ctx.fillStyle = '#18110c';
  for (const p of POCKETS) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, POCKET_R, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coins
  for (const c of coins) {
    if (c.pocketed) continue;
    ctx.fillStyle = c.kind === 'queen' ? '#b53127' : c.kind === 'white' ? '#f7eed9' : '#262322';
    ctx.strokeStyle = c.kind === 'white' ? '#b8a88a' : '#000';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Striker
  if (striker && !striker.pocketed) {
    ctx.fillStyle = '#f5c26b';
    ctx.strokeStyle = '#5c3a21';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(striker.x, striker.y, striker.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Aim line
  if (dragging && dragPos && phase === 'aim') {
    const dx = striker.x - dragPos.x;
    const dy = striker.y - dragPos.y;
    ctx.save();
    ctx.strokeStyle = 'rgba(181, 49, 39, 0.75)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(striker.x, striker.y);
    ctx.lineTo(striker.x + dx * 1.8, striker.y + dy * 1.8);
    ctx.stroke();
    ctx.restore();
  }
}

startMatch();
requestAnimationFrame(step);
