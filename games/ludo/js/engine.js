/**
 * Classic 15x15 Ludo track coordinates & rules.
 * Progress: -1 = in yard, 0..50 = outer track, 51..55 = home stretch, 56 = finished.
 */

export const COLORS = [
  { id: 'red', name: 'RED', hex: '#ef4444', startIdx: 0 },
  { id: 'green', name: 'GREEN', hex: '#22c55e', startIdx: 13 },
  { id: 'yellow', name: 'YELLOW', hex: '#eab308', startIdx: 26 },
  { id: 'blue', name: 'BLUE', hex: '#3b82f6', startIdx: 39 },
];

export const SAFE_TRACK_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// 52 outer track cells [col, row] on a 15x15 grid (0..14)
export const OUTER_TRACK = [
  [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0], [8, 0],
  [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7], [14, 8],
  [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14], [6, 14],
  [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7], [0, 6],
];

export const HOME_STRETCHES = {
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  green: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  yellow: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
  blue: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
};

export const YARD_SLOTS = {
  red: [[1.8, 1.8], [3.5, 1.8], [1.8, 3.5], [3.5, 3.5]],
  green: [[10.5, 1.8], [12.2, 1.8], [10.5, 3.5], [12.2, 3.5]],
  yellow: [[10.5, 10.5], [12.2, 10.5], [10.5, 12.2], [12.2, 12.2]],
  blue: [[1.8, 10.5], [3.5, 10.5], [1.8, 12.2], [3.5, 12.2]],
};

export function canTokenMove(progress, roll) {
  if (progress === -1) return roll === 6;
  return progress + roll <= 56;
}

export function getGlobalTrackIndex(colorIdx, progress) {
  if (progress < 0 || progress > 50) return null;
  return (COLORS[colorIdx].startIdx + progress) % 52;
}

export function getTokenGridPos(colorIdx, tokenIdx, progress) {
  const colorId = COLORS[colorIdx].id;
  if (progress === -1) {
    return YARD_SLOTS[colorId][tokenIdx];
  }
  if (progress <= 50) {
    const g = getGlobalTrackIndex(colorIdx, progress);
    return OUTER_TRACK[g];
  }
  const homeIdx = Math.min(5, progress - 51);
  return HOME_STRETCHES[colorId][homeIdx];
}
