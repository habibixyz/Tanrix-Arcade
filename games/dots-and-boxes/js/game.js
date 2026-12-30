const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

const btnSize = document.getElementById('btn-size');
const btnMode = document.getElementById('btn-mode');
const btnSound = document.getElementById('btn-sound');
const btnPause = document.getElementById('btn-pause');
const pauseOverlay = document.getElementById('pause-overlay');
const btnResume = document.getElementById('btn-resume');
const btnPauseRestart = document.getElementById('btn-pause-restart');
const btnRestart = document.getElementById('btn-restart');
const btnAgain = document.getElementById('btn-again');

const pill1 = document.getElementById('pill-1');
const pill2 = document.getElementById('pill-2');
const p1Name = document.getElementById('p1-name');
const p2Name = document.getElementById('p2-name');
const p1ScoreEl = document.getElementById('p1-score');
const p2ScoreEl = document.getElementById('p2-score');
const turnStatus = document.getElementById('turn-status');
const winOverlay = document.getElementById('win-overlay');
const winTitle = document.getElementById('win-title');
const winSub = document.getElementById('win-sub');

const SIZES = [4, 5, 6]; // boxes per side (dots = size + 1)
const COLORS = {
  1: { line: '#38bdf8', fill: 'rgba(56, 189, 248, 0.24)', text: '#bae6fd' },
  2: { line: '#fb7185', fill: 'rgba(251, 113, 133, 0.24)', text: '#fecdd3' },
};

let sizeIdx = 1; // 5x5 default
let vsAI = true;
let muted = false;
let audioCtx = null;

let boxCount = 5;
let hEdges = []; // [row][col] owner 0|1|2
let vEdges = []; // [row][col] owner 0|1|2
let boxes = [];  // [row][col] owner 0|1|2
let boxAnim = []; // [row][col] scale 0..1
let turn = 1;
let scores = { 1: 0, 2: 0 };
let hoverEdge = null; // { type: 'h'|'v', r, c }
let lastEdge = null;
let gameOver = false;
let paused = false;
let aiTimer = null;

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
  } catch { /* ignore audio errors */ }
}

function setPaused(next) {
  if (gameOver) return;
  paused = next;
  pauseOverlay.classList.toggle('hidden', !paused);
  if (paused && aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  } else if (!paused && vsAI && turn === 2 && !gameOver) {
    aiTimer = setTimeout(runAITurn, 320);
  }
}

function startMatch() {
  if (aiTimer) clearTimeout(aiTimer);
  aiTimer = null;
  boxCount = SIZES[sizeIdx];
  const dots = boxCount + 1;
  hEdges = Array.from({ length: dots }, () => Array(boxCount).fill(0));
  vEdges = Array.from({ length: boxCount }, () => Array(dots).fill(0));
  boxes = Array.from({ length: boxCount }, () => Array(boxCount).fill(0));
  boxAnim = Array.from({ length: boxCount }, () => Array(boxCount).fill(0));
  turn = 1;
  scores = { 1: 0, 2: 0 };
  hoverEdge = null;
  lastEdge = null;
  gameOver = false;
  paused = false;
  pauseOverlay.classList.add('hidden');
  winOverlay.classList.add('hidden');
  syncUI();
}

function syncUI(customStatus) {
  btnSize.textContent = `${boxCount}×${boxCount}`;
  btnMode.textContent = vsAI ? 'vs AI' : '2P Local';
  p1Name.textContent = vsAI ? 'YOU' : 'P1';
  p2Name.textContent = vsAI ? 'BOT' : 'P2';
  p1ScoreEl.textContent = String(scores[1]);
  p2ScoreEl.textContent = String(scores[2]);
  pill1.classList.toggle('active', turn === 1 && !gameOver);
  pill2.classList.toggle('active', turn === 2 && !gameOver);

  if (customStatus) {
    turnStatus.textContent = customStatus;
  } else if (gameOver) {
    turnStatus.textContent = 'MATCH OVER';
  } else if (vsAI && turn === 2) {
    turnStatus.textContent = 'BOT THINKING...';
  } else {
    turnStatus.textContent = `${turn === 1 ? p1Name.textContent : p2Name.textContent}'S TURN`;
  }
}

function boxSidesCount(r, c, h = hEdges, v = vEdges) {
  let count = 0;
  if (h[r][c]) count++;
  if (h[r + 1][c]) count++;
  if (v[r][c]) count++;
  if (v[r][c + 1]) count++;
  return count;
}

function applyMove(type, r, c) {
  if (gameOver) return;
  if (type === 'h' && hEdges[r][c]) return;
  if (type === 'v' && vEdges[r][c]) return;

  if (type === 'h') hEdges[r][c] = turn;
  else vEdges[r][c] = turn;
  lastEdge = { type, r, c };

  let claimed = 0;
  const checkBox = (br, bc) => {
    if (br < 0 || bc < 0 || br >= boxCount || bc >= boxCount) return;
    if (!boxes[br][bc] && boxSidesCount(br, bc) === 4) {
      boxes[br][bc] = turn;
      boxAnim[br][bc] = 0.05;
      scores[turn]++;
      claimed++;
    }
  };

  if (type === 'h') {
    checkBox(r - 1, c);
    checkBox(r, c);
  } else {
    checkBox(r, c - 1);
    checkBox(r, c);
  }

  if (claimed > 0) {
    playTone(580 + claimed * 120, 0.14, 'triangle', 0.1);
  } else {
    playTone(300, 0.06, 'sine', 0.06);
  }

  if (scores[1] + scores[2] === boxCount * boxCount) {
    gameOver = true;
    syncUI();
    setTimeout(() => {
      if (scores[1] > scores[2]) {
        winTitle.textContent = `${p1Name.textContent} Win${vsAI ? '' : 's'}!`;
        playTone(660, 0.2, 'triangle', 0.12);
      } else if (scores[2] > scores[1]) {
        winTitle.textContent = `${p2Name.textContent} Wins!`;
        playTone(240, 0.25, 'sawtooth', 0.08);
      } else {
        winTitle.textContent = "It's a Draw!";
      }
      winSub.textContent = `Final Score: ${scores[1]} – ${scores[2]}`;
      winOverlay.classList.remove('hidden');
    }, 350);
    return;
  }

  if (claimed === 0) {
    turn = turn === 1 ? 2 : 1;
    syncUI();
  } else {
    syncUI(`${turn === 1 ? p1Name.textContent : p2Name.textContent} +${claimed} · BONUS!`);
  }

  if (vsAI && turn === 2 && !gameOver) {
    aiTimer = setTimeout(runAITurn, 380);
  }
}

function getAllAvailableMoves() {
  const moves = [];
  for (let r = 0; r <= boxCount; r++) {
    for (let c = 0; c < boxCount; c++) {
      if (!hEdges[r][c]) moves.push({ type: 'h', r, c });
    }
  }
  for (let r = 0; r < boxCount; r++) {
    for (let c = 0; c <= boxCount; c++) {
      if (!vEdges[r][c]) moves.push({ type: 'v', r, c });
    }
  }
  return moves;
}

function adjacentBoxes(move) {
  const list = [];
  if (move.type === 'h') {
    if (move.r > 0) list.push([move.r - 1, move.c]);
    if (move.r < boxCount) list.push([move.r, move.c]);
  } else {
    if (move.c > 0) list.push([move.r, move.c - 1]);
    if (move.c < boxCount) list.push([move.r, move.c]);
  }
  return list;
}

function runAITurn() {
  if (paused || gameOver || turn !== 2) return;
  const moves = getAllAvailableMoves();
  if (moves.length === 0) return;

  // 1. Complete any box that already has 3 sides
  const scoringMoves = moves.filter((m) =>
    adjacentBoxes(m).some(([br, bc]) => boxSidesCount(br, bc) === 3)
  );
  if (scoringMoves.length > 0) {
    const pick = scoringMoves[Math.floor(Math.random() * scoringMoves.length)];
    applyMove(pick.type, pick.r, pick.c);
    return;
  }

  // 2. Pick a safe move that doesn't give any adjacent box its 3rd side
  const safeMoves = moves.filter((m) =>
    adjacentBoxes(m).every(([br, bc]) => boxSidesCount(br, bc) < 2)
  );
  if (safeMoves.length > 0) {
    const pick = safeMoves[Math.floor(Math.random() * safeMoves.length)];
    applyMove(pick.type, pick.r, pick.c);
    return;
  }

  // 3. Forced to give away a box: pick one that minimizes immediate 3-sided boxes created
  let best = moves[0];
  let bestRisk = Infinity;
  for (const m of moves) {
    const risk = adjacentBoxes(m).filter(([br, bc]) => boxSidesCount(br, bc) === 2).length;
    if (risk < bestRisk) {
      bestRisk = risk;
      best = m;
    }
  }
  applyMove(best.type, best.r, best.c);
}

function getLayout() {
  const pad = 54;
  const span = canvas.width - pad * 2;
  const step = span / boxCount;
  return { pad, step };
}

function hitTestEdge(px, py) {
  const { pad, step } = getLayout();
  const threshold = step * 0.34;
  let best = null;
  let bestDist = threshold;

  for (let r = 0; r <= boxCount; r++) {
    for (let c = 0; c < boxCount; c++) {
      if (hEdges[r][c]) continue;
      const cx = pad + (c + 0.5) * step;
      const cy = pad + r * step;
      const d = Math.hypot(px - cx, py - cy);
      if (d < bestDist) {
        bestDist = d;
        best = { type: 'h', r, c };
      }
    }
  }

  for (let r = 0; r < boxCount; r++) {
    for (let c = 0; c <= boxCount; c++) {
      if (vEdges[r][c]) continue;
      const cx = pad + c * step;
      const cy = pad + (r + 0.5) * step;
      const d = Math.hypot(px - cx, py - cy);
      if (d < bestDist) {
        bestDist = d;
        best = { type: 'v', r, c };
      }
    }
  }
  return best;
}

function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * canvas.width,
    y: ((e.clientY - rect.top) / rect.height) * canvas.height,
  };
}

canvas.addEventListener('pointermove', (e) => {
  if (paused || gameOver || (vsAI && turn === 2)) {
    hoverEdge = null;
    return;
  }
  const pt = canvasPoint(e);
  hoverEdge = hitTestEdge(pt.x, pt.y);
});

canvas.addEventListener('pointerleave', () => {
  hoverEdge = null;
});

canvas.addEventListener('pointerdown', (e) => {
  if (paused || gameOver || (vsAI && turn === 2)) return;
  const pt = canvasPoint(e);
  const edge = hitTestEdge(pt.x, pt.y);
  if (edge) {
    hoverEdge = null;
    applyMove(edge.type, edge.r, edge.c);
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') setPaused(!paused);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && !gameOver) setPaused(true);
});

btnPause.addEventListener('click', () => setPaused(true));
btnResume.addEventListener('click', () => setPaused(false));
btnPauseRestart.addEventListener('click', startMatch);

btnSize.addEventListener('click', () => {
  sizeIdx = (sizeIdx + 1) % SIZES.length;
  startMatch();
});

btnMode.addEventListener('click', () => {
  vsAI = !vsAI;
  startMatch();
});

btnSound.addEventListener('click', () => {
  muted = !muted;
  btnSound.textContent = muted ? '🔇' : '🔊';
});

btnRestart.addEventListener('click', startMatch);
btnAgain.addEventListener('click', startMatch);

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const { pad, step } = getLayout();

  // Draw claimed boxes
  for (let r = 0; r < boxCount; r++) {
    for (let c = 0; c < boxCount; c++) {
      const owner = boxes[r][c];
      if (!owner) continue;
      if (boxAnim[r][c] < 1) {
        boxAnim[r][c] = Math.min(1, boxAnim[r][c] + 0.12);
      }
      const s = boxAnim[r][c];
      const cx = pad + (c + 0.5) * step;
      const cy = pad + (r + 0.5) * step;
      const size = (step - 10) * s;

      ctx.fillStyle = COLORS[owner].fill;
      ctx.beginPath();
      ctx.roundRect(cx - size / 2, cy - size / 2, size, size, 10);
      ctx.fill();

      if (s > 0.6) {
        ctx.fillStyle = COLORS[owner].text;
        ctx.font = `800 ${Math.round(step * 0.34)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const label = vsAI ? (owner === 1 ? 'Y' : 'B') : `P${owner}`;
        ctx.fillText(label, cx, cy + 1);
      }
    }
  }

  // Draw subtle guide lines
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let r = 0; r <= boxCount; r++) {
    for (let c = 0; c < boxCount; c++) {
      if (hEdges[r][c]) continue;
      ctx.beginPath();
      ctx.moveTo(pad + c * step, pad + r * step);
      ctx.lineTo(pad + (c + 1) * step, pad + r * step);
      ctx.stroke();
    }
  }
  for (let r = 0; r < boxCount; r++) {
    for (let c = 0; c <= boxCount; c++) {
      if (vEdges[r][c]) continue;
      ctx.beginPath();
      ctx.moveTo(pad + c * step, pad + r * step);
      ctx.lineTo(pad + c * step, pad + (r + 1) * step);
      ctx.stroke();
    }
  }

  // Draw hover preview
  if (hoverEdge) {
    ctx.strokeStyle = COLORS[turn].line;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 8;
    ctx.beginPath();
    if (hoverEdge.type === 'h') {
      ctx.moveTo(pad + hoverEdge.c * step, pad + hoverEdge.r * step);
      ctx.lineTo(pad + (hoverEdge.c + 1) * step, pad + hoverEdge.r * step);
    } else {
      ctx.moveTo(pad + hoverEdge.c * step, pad + hoverEdge.r * step);
      ctx.lineTo(pad + hoverEdge.c * step, pad + (hoverEdge.r + 1) * step);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Draw placed edges
  ctx.lineWidth = 8;
  for (let r = 0; r <= boxCount; r++) {
    for (let c = 0; c < boxCount; c++) {
      const owner = hEdges[r][c];
      if (!owner) continue;
      const isLast = lastEdge && lastEdge.type === 'h' && lastEdge.r === r && lastEdge.c === c;
      ctx.strokeStyle = COLORS[owner].line;
      ctx.shadowColor = isLast ? COLORS[owner].line : 'transparent';
      ctx.shadowBlur = isLast ? 14 : 0;
      ctx.beginPath();
      ctx.moveTo(pad + c * step, pad + r * step);
      ctx.lineTo(pad + (c + 1) * step, pad + r * step);
      ctx.stroke();
    }
  }
  for (let r = 0; r < boxCount; r++) {
    for (let c = 0; c <= boxCount; c++) {
      const owner = vEdges[r][c];
      if (!owner) continue;
      const isLast = lastEdge && lastEdge.type === 'v' && lastEdge.r === r && lastEdge.c === c;
      ctx.strokeStyle = COLORS[owner].line;
      ctx.shadowColor = isLast ? COLORS[owner].line : 'transparent';
      ctx.shadowBlur = isLast ? 14 : 0;
      ctx.beginPath();
      ctx.moveTo(pad + c * step, pad + r * step);
      ctx.lineTo(pad + c * step, pad + (r + 1) * step);
      ctx.stroke();
    }
  }
  ctx.shadowBlur = 0;

  // Draw dots
  for (let r = 0; r <= boxCount; r++) {
    for (let c = 0; c <= boxCount; c++) {
      const x = pad + c * step;
      const y = pad + r * step;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(x, y, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  requestAnimationFrame(draw);
}

startMatch();
requestAnimationFrame(draw);
