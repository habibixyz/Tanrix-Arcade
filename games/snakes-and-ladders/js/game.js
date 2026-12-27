import { LADDERS, SNAKES, squareToXY, resolveSquareMove } from './board.js';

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
  { id: 'ai', label: 'vs AI', players: [{ name: 'YOU', color: '#f5c26b', ai: false }, { name: 'BOT', color: '#38bdf8', ai: true }] },
  { id: '2p', label: '2P Local', players: [{ name: 'P1', color: '#f5c26b', ai: false }, { name: 'P2', color: '#38bdf8', ai: false }] },
  { id: '4p', label: '4P Local', players: [{ name: 'P1', color: '#f5c26b', ai: false }, { name: 'P2', color: '#38bdf8', ai: false }, { name: 'P3', color: '#fb7185', ai: false }, { name: 'P4', color: '#a78bfa', ai: false }] },
];

let modeIdx = 0;
let players = [];
let turnIdx = 0;
let busy = false;

function startMatch() {
  const m = MODES[modeIdx];
  btnMode.textContent = m.label;
  players = m.players.map((p) => ({ ...p, pos: 1 }));
  turnIdx = 0;
  busy = false;
  diceBox.textContent = '🎲';
  winOverlay.classList.add('hidden');
  syncTurnUI();
  render();
}

function syncTurnUI(msg = null) {
  const p = players[turnIdx];
  turnPill.textContent = msg || `${p.name} · ROLL DICE`;
  turnPill.style.borderColor = p.color;
  btnRoll.disabled = busy || p.ai;
}

btnMode.addEventListener('click', () => {
  modeIdx = (modeIdx + 1) % MODES.length;
  startMatch();
});
btnAgain.addEventListener('click', startMatch);

async function doRoll() {
  if (busy) return;
  busy = true;
  btnRoll.disabled = true;

  // Quick dice spin
  for (let i = 0; i < 6; i++) {
    diceBox.textContent = String(1 + Math.floor(Math.random() * 6));
    await new Promise((r) => setTimeout(r, 55));
  }
  const roll = 1 + Math.floor(Math.random() * 6);
  diceBox.textContent = String(roll);

  const p = players[turnIdx];
  const res = resolveSquareMove(p.pos, roll);

  if (res.event === 'overshot') {
    syncTurnUI(`${p.name} ROLLED ${roll} · NEED ${100 - p.pos}`);
    await new Promise((r) => setTimeout(r, 650));
  } else {
    // Hop step-by-step
    for (let sq = p.pos + 1; sq <= res.target; sq++) {
      p.pos = sq;
      render();
      await new Promise((r) => setTimeout(r, 140));
    }
    if (res.event === 'ladder' || res.event === 'snake') {
      syncTurnUI(res.event === 'ladder' ? `${p.name} · LADDER UP!` : `${p.name} · SNAKE SLIDE!`);
      await new Promise((r) => setTimeout(r, 260));
      p.pos = res.final;
      render();
      await new Promise((r) => setTimeout(r, 320));
    }
  }

  if (p.pos === 100) {
    winTitle.textContent = `${p.name} Wins!`;
    winOverlay.classList.remove('hidden');
    busy = false;
    return;
  }

  if (roll !== 6) {
    turnIdx = (turnIdx + 1) % players.length;
  } else {
    syncTurnUI(`${p.name} ROLLED 6 · BONUS TURN!`);
    await new Promise((r) => setTimeout(r, 450));
  }

  busy = false;
  syncTurnUI();
  if (players[turnIdx].ai) {
    setTimeout(doRoll, 550);
  }
}

btnRoll.addEventListener('click', doRoll);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !btnRoll.disabled) {
    e.preventDefault();
    doRoll();
  }
});

function render() {
  const S = 600;
  const cell = S / 10;

  // Grid tiles
  for (let sq = 1; sq <= 100; sq++) {
    const pt = squareToXY(sq, S);
    const x = pt.x - cell / 2;
    const y = pt.y - cell / 2;
    const row = Math.floor((sq - 1) / 10);
    const isAlt = (sq + row) % 2 === 0;
    ctx.fillStyle = sq === 100 ? '#ca8a04' : isAlt ? '#1a2e25' : '#13221b';
    ctx.fillRect(x, y, cell, cell);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.strokeRect(x, y, cell, cell);

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(sq), x + 5, y + 16);
  }

  // Ladders
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 4;
  for (const [from, to] of Object.entries(LADDERS)) {
    const a = squareToXY(Number(from), S);
    const b = squareToXY(to, S);
    ctx.beginPath();
    ctx.moveTo(a.x - 6, a.y);
    ctx.lineTo(b.x - 6, b.y);
    ctx.moveTo(a.x + 6, a.y);
    ctx.lineTo(b.x + 6, b.y);
    ctx.stroke();
  }

  // Snakes
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 5;
  for (const [from, to] of Object.entries(SNAKES)) {
    const a = squareToXY(Number(from), S);
    const b = squareToXY(to, S);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo((a.x + b.x) / 2 + 28, (a.y + b.y) / 2, b.x, b.y);
    ctx.stroke();
  }

  // Player tokens
  players.forEach((p, idx) => {
    const pt = squareToXY(p.pos, S);
    const ox = (idx % 2 === 0 ? -1 : 1) * 7;
    const oy = (idx < 2 ? -1 : 1) * 7;
    ctx.fillStyle = p.color;
    ctx.strokeStyle = '#08120c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pt.x + ox, pt.y + oy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
}

startMatch();
