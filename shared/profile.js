const HANDLE_KEY = 'opb_player_name_v1';

export function getPlayerHandle() {
  try {
    return localStorage.getItem(HANDLE_KEY) || '';
  } catch (_) {
    return '';
  }
}

export function setPlayerHandle(name) {
  const clean = String(name || '').trim().slice(0, 18);
  try {
    if (clean) localStorage.setItem(HANDLE_KEY, clean);
  } catch (_) {}
  return clean;
}

export function readGameBest(game) {
  if (!game.bestKey) return null;
  try {
    const raw = localStorage.getItem(game.bestKey);
    if (!raw) return null;
    if (game.bestField) {
      const parsed = JSON.parse(raw);
      return Number(parsed[game.bestField]) || 0;
    }
    return Number(raw) || 0;
  } catch (_) {
    return null;
  }
}
