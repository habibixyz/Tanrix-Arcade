import { getPlayerHandle, setPlayerHandle } from './shared/profile.js';

const GAMES = [
  {
    id: 'one-pixel-bridge',
    section: 'arcade',
    title: 'One-Pixel Bridge',
    tagline: 'Hold to grow, release to drop, and land dead-center. Cross 50 bridges to reach The Summit.',
    path: './games/one-pixel-bridge/',
    cover: './games/one-pixel-bridge/icon-512.png',
    status: 'live',
  },
  {
    id: 'carrom',
    section: 'board',
    title: 'Carrom',
    tagline: 'Pull and flick the striker with real physics. Pocket coins and the Red Queen vs. AI or 2P.',
    path: './games/carrom/',
    cover: './games/carrom/cover.png',
    status: 'live',
  },
  {
    id: 'snakes-and-ladders',
    section: 'board',
    title: 'Snakes & Ladders',
    tagline: 'Classic 10x10 board with animated hops, ladders, and snakes. Play vs. AI or up to 4 friends.',
    path: './games/snakes-and-ladders/',
    cover: './games/snakes-and-ladders/cover.png',
    status: 'live',
  },
  {
    id: 'ludo',
    section: 'board',
    title: 'Ludo',
    tagline: 'Classic four-color race with safe stars, captures, and home-stretch sprints vs. AI or local.',
    path: './games/ludo/',
    cover: './games/ludo/cover.png',
    status: 'live',
  },
  {
    id: 'dots-and-boxes',
    section: 'board',
    title: 'Dots & Boxes',
    tagline: 'Connect dots, trap chains, and claim boxes for bonus turns vs. smart AI or 2P Local.',
    path: './games/dots-and-boxes/',
    cover: './games/dots-and-boxes/cover.svg',
    status: 'live',
  },
  {
    id: 'merge-drop',
    section: 'arcade',
    title: 'Merge Drop',
    tagline: 'Drop and bounce numbered orbs to merge 2s all the way up to 2048 before the cup overflows.',
    path: './games/merge-drop/',
    cover: './games/merge-drop/cover.svg',
    status: 'live',
  },
  {
    id: 'orbit-pin',
    section: 'arcade',
    title: 'Orbit Pin',
    tagline: 'Time your taps to stick pins into a spinning core, snag gold gems, and survive boss rounds.',
    path: './games/orbit-pin/',
    cover: './games/orbit-pin/cover.svg',
    status: 'live',
  },
];

const gridArcade = document.getElementById('grid-arcade');
const gridBoard = document.getElementById('grid-board');
const handleInput = document.getElementById('handle-input');
const btnSaveHandle = document.getElementById('btn-save-handle');
const btnInstall = document.getElementById('btn-install');

handleInput.value = getPlayerHandle();
btnSaveHandle.addEventListener('click', () => {
  const saved = setPlayerHandle(handleInput.value);
  handleInput.value = saved;
  btnSaveHandle.textContent = saved ? 'Saved' : 'Save';
  setTimeout(() => { btnSaveHandle.textContent = 'Save'; }, 1200);
});

let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  btnInstall.classList.remove('hidden');
});
btnInstall.addEventListener('click', async () => {
  if (!deferredPrompt) return;
  deferredPrompt.prompt();
  await deferredPrompt.userChoice.catch(() => {});
  deferredPrompt = null;
  btnInstall.classList.add('hidden');
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

function buildCard(g) {
  const el = document.createElement('a');
  el.className = 'game-card';
  el.href = g.path;
  el.innerHTML = `
    <div class="card-cover">
      <img src="${g.cover}" alt="${g.title}" loading="lazy" />
    </div>
    <div class="card-body">
      <h3 class="card-title">${g.title}</h3>
      <p class="card-desc">${g.tagline}</p>
    </div>
  `;
  return el;
}

function renderGames() {
  gridArcade.innerHTML = '';
  gridBoard.innerHTML = '';

  for (const g of GAMES) {
    if (g.status !== 'live') continue;
    const card = buildCard(g);
    if (g.section === 'arcade') gridArcade.appendChild(card);
    else gridBoard.appendChild(card);
  }
}

renderGames();
