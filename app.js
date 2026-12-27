import { getPlayerHandle, setPlayerHandle, readGameBest } from './shared/profile.js';

const grid = document.getElementById('games-grid');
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

async function renderGames() {
  const res = await fetch('./games.json');
  const games = await res.json();
  grid.innerHTML = '';

  for (const g of games) {
    const isLive = g.status === 'live';
    const el = document.createElement(isLive ? 'a' : 'div');
    el.className = `card ${isLive ? 'live' : 'soon'}`;
    if (isLive) el.href = g.path;

    const best = isLive ? readGameBest(g) : null;
    const bestLabel = best !== null && best > 0 ? `BEST: ${best}` : 'NEW';

    el.innerHTML = `
      <div class="cover" style="border-bottom: 2px solid ${g.accent || '#f5c26b'}">
        ${g.cover
          ? `<img src="${g.cover}" alt="${g.title}" loading="lazy" />`
          : `<span class="cover-placeholder">${g.title}</span>`}
      </div>
      <div class="card-body">
        <div class="week-row">
          <span>WEEK ${String(g.week).padStart(2, '0')}</span>
          <div class="tags">${(g.tags || []).map((t) => `<span class="tag">${t}</span>`).join('')}</div>
        </div>
        <h2>${g.title}</h2>
        <p>${g.tagline}</p>
        <div class="card-foot">
          <span>${isLive ? bestLabel : 'DROPPING SOON'}</span>
          <span class="play-cta">${isLive ? 'PLAY →' : 'LOCKED'}</span>
        </div>
      </div>
    `;
    grid.appendChild(el);
  }
}

renderGames();
