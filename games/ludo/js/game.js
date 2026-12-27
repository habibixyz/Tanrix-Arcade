import {
  COLORS,
  SAFE_TRACK_INDICES,
  OUTER_TRACK,
  HOME_STRETCHES,
  canTokenMove,
  getGlobalTrackIndex,
  getTokenGridPos,
} from './engine.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const turnPill = document.getElementById('turn-pill');
const btnMode = document.getElementById('btn-mode');
const diceBox = document.getElementById('dice-box');
const btnRoll = document.getElementById('btn-roll');
const winOverlay = document.getElementById('win-overlay');
const winTitle = document.getElementById('win-title');
const btnAgain = document.getElementById('btn-again');

const MODES = [
  { label: 'vs 3 AI', activeIndices: [0, 1, 2, 3], aiSet: new Set([1, 2, 3]) },
  { label: 'vs 1 AI', activeIndices: [0, 2], aiSet: new Set([2]) },
  { label: '2P Local', activeIndices: [0, 2], aiSet: new Set() },
  { label: '4P Local', activeIndices: [0, 1, 2, 3], aiSet: new Set() },
];

let modeIdx = 0;
let players = [];
let turnPos = 0;
let phase = 'roll'; // 'roll' | 'pick' | 'anim' | 'over'
let currentRoll = 0;
let movableTokens = [];

function startMatch() {
  const m = MODES[modeIdx];
  btnMode.textContent = m.label;
  players = m.activeIndices.map((colorIdx) => ({
    colorIdx,
    ...COLORS[colorIdx],
    ai: m.aiSet.has(colorIdx),
    tokens: [-1, -1, -1, -1],
  }));
  turnPos = 0;
  phase = 'roll';
  currentRoll = 0;
  movableTokens = [];
  diceBox.textContent = '🎲';
  winOverlay.classList.add('hidden');
  syncUI();
  render();
}

function syncUI(msg = null) {
  const p = players[turnPos];
  turnPill.textContent = msg || `${p.name} · ${phase === 'pick' ? 'TAP TOKEN' : 'ROLL DICE'}`;
  turnPill.style.borderColor = p.hex;
  btnRoll.disabled = phase !== 'roll' || p.ai;
}

btnMode.addEventListener('click', () => {
  modeIdx = (modeIdx + 1) % MODES.length;
  startMatch();
});
btnAgain.addEventListener('click', startMatch);

async function doRoll() {
  if (phase !== 'roll') return;
  phase = 'anim';
  btnRoll.disabled = true;

  for (let i = 0; i < 5; i++) {
    diceBox.textContent = String(1 + Math.floor(Math.random() * 6));
    await new Promise((r) => setTimeout(r, 50));
  }
  currentRoll = 1 + Math.floor(Math.random() * 6);
  diceBox.textContent = String(currentRoll);

  const p = players[turnPos];
  movableTokens = p.tokens
    .map((prog, idx) => (canTokenMove(prog, currentRoll) ? idx : -1))
    .filter((idx) => idx !== -1);

  if (movableTokens.length === 0) {
    syncUI(`${p.name} · NO MOVES`);
    await new Promise((r) => setTimeout(r, 550));
    advanceTurn(false);
    return;
  }

  if (p.ai) {
    // Prefer captures or leaving yard, otherwise advance furthest token
    let pick = movableTokens[0];
    for (const tIdx of movableTokens) {
      if (p.tokens[tIdx] === -1 && currentRoll === 6) { pick = tIdx; break; }
      if (p.tokens[tIdx] > p.tokens[pick]) pick = tIdx;
    }
    await new Promise((r) => setTimeout(r, 350));
    moveToken(pick);
    return;
  }

  if (movableTokens.length === 1) {
    await new Promise((r) => setTimeout(r, 220));
    moveToken(movableTokens[0]);
    return;
  }

  phase = 'pick';
  syncUI();
  render();
}

function moveToken(tokenIdx) {
  const p = players[turnPos];
  const prev = p.tokens[tokenIdx];
  const next = prev === -1 ? 0 : prev + currentRoll;
  p.tokens[tokenIdx] = next;

  let captured = false;
  const gIdx = getGlobalTrackIndex(p.colorIdx, next);
  if (gIdx !== null && !SAFE_TRACK_INDICES.has(gIdx)) {
    for (const opp of players) {
      if (opp.colorIdx === p.colorIdx) continue;
      opp.tokens.forEach((oProg, oIdx) => {
        if (getGlobalTrackIndex(opp.colorIdx, oProg) === gIdx) {
          opp.tokens[oIdx] = -1;
          captured = true;
        }
      });
    }
  }

  movableTokens = [];
  render();

  if (p.tokens.every((t) => t === 56)) {
    phase = 'over';
    winTitle.textContent = `${p.name} Wins!`;
    winOverlay.classList.remove('hidden');
    return;
  }

  const bonus = currentRoll === 6 || captured || next === 56;
  advanceTurn(bonus);
}

function advanceTurn(bonus) {
  if (!bonus) {
    turnPos = (turnPos + 1) % players.length;
  }
  phase = 'roll';
  syncUI();
  render();
  if (players[turnPos].ai) {
    setTimeout(doRoll, 500);
  }
}

btnRoll.addEventListener('click', doRoll);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !btnRoll.disabled) {
    e.preventDefault();
    doRoll();
  }
});

canvas.addEventListener('pointerdown', (e) => {
  if (phase !== 'pick') return;
  const rect = canvas.getBoundingClientRect();
  const bx = ((e.clientX - rect.left) / rect.width) * 600;
  const by = ((e.clientY - rect.top) / rect.height) * 600;
  const cell = 600 / 15;
  const p = players[turnPos];

  for (const tIdx of movableTokens) {
    const [gx, gy] = getTokenGridPos(p.colorIdx, tIdx, p.tokens[tIdx]);
    const px = (gx + 0.5) * cell;
    const py = (gy + 0.5) * cell;
    if (Math.hypot(bx - px, by - py) <= cell * 0.85) {
      moveToken(tIdx);
      return;
    }
  }
});

function render() {
  const S = 600;
  const cell = S / 15;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, S, S);

  // 4 corner yards
  const yards = [
    { x: 0, y: 0, c: '#ef4444' },
    { x: 9 * cell, y: 0, c: '#22c55e' },
    { x: 9 * cell, y: 9 * cell, c: '#eab308' },
    { x: 0, y: 9 * cell, c: '#3b82f6' },
  ];
  for (const y of yards) {
    ctx.fillStyle = y.c;
    ctx.fillRect(y.x, y.y, 6 * cell, 6 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(y.x + cell, y.y + cell, 4 * cell, 4 * cell);
  }

  // Home stretches
  for (const c of COLORS) {
    ctx.fillStyle = c.hex;
    for (let i = 0; i < 5; i++) {
      const [gx, gy] = HOME_STRETCHES[c.id][i];
      ctx.fillRect(gx * cell, gy * cell, cell, cell);
    }
    // Start tile tint
    const [sx, sy] = OUTER_TRACK[c.startIdx];
    ctx.fillRect(sx * cell, sy * cell, cell, cell);
  }

  // Center home triangles
  const cx = 7.5 * cell;
  const cy = 7.5 * cell;
  const tris = [
    { p1: [6 * cell, 6 * cell], p2: [6 * cell, 9 * cell], c: '#ef4444' },
    { p1: [6 * cell, 6 * cell], p2: [9 * cell, 6 * cell], c: '#22c55e' },
    { p1: [9 * cell, 6 * cell], p2: [9 * cell, 9 * cell], c: '#eab308' },
    { p1: [6 * cell, 9 * cell], p2: [9 * cell, 9 * cell], c: '#3b82f6' },
  ];
  for (const t of tris) {
    ctx.fillStyle = t.c;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(t.p1[0], t.p1[1]);
    ctx.lineTo(t.p2[0], t.p2[1]);
    ctx.closePath();
    ctx.fill();
  }

  // Track grid lines + safe stars
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 52; i++) {
    const [gx, gy] = OUTER_TRACK[i];
    ctx.strokeRect(gx * cell, gy * cell, cell, cell);
    if (SAFE_TRACK_INDICES.has(i)) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
      ctx.font = '700 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★', (gx + 0.5) * cell, (gy + 0.52) * cell);
    }
  }

  // Tokens
  players.forEach((p, pIdx) => {
    const isCurrent = pIdx === turnPos;
    p.tokens.forEach((prog, tIdx) => {
      const [gx, gy] = getTokenGridPos(p.colorIdx, tIdx, prog);
      const px = (gx + 0.5) * cell;
      const py = (gy + 0.5) * cell;
      const highlight = isCurrent && phase === 'pick' && movableTokens.includes(tIdx);

      if (highlight) {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(px, py, cell * 0.44, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = p.hex;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(px, py, cell * 0.33, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  });
}

startMatch();
