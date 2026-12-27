export const LADDERS = {
  4: 25,
  13: 46,
  33: 49,
  42: 63,
  50: 69,
  62: 81,
  74: 92,
};

export const SNAKES = {
  27: 5,
  40: 3,
  43: 18,
  54: 31,
  66: 45,
  76: 58,
  89: 53,
  99: 41,
};

/**
 * Converts square 1..100 to board center coordinates (x, y) for a given boardSize.
 */
export function squareToXY(square, boardSize = 600) {
  const s = Math.max(1, Math.min(100, square)) - 1;
  const rowFromBottom = Math.floor(s / 10);
  const colInRow = s % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  const row = 9 - rowFromBottom;
  const cell = boardSize / 10;
  return {
    x: col * cell + cell / 2,
    y: row * cell + cell / 2,
  };
}

export function resolveSquareMove(current, roll) {
  const next = current + roll;
  if (next > 100) {
    return { target: current, final: current, event: 'overshot' };
  }
  if (LADDERS[next]) {
    return { target: next, final: LADDERS[next], event: 'ladder' };
  }
  if (SNAKES[next]) {
    return { target: next, final: SNAKES[next], event: 'snake' };
  }
  return { target: next, final: next, event: 'normal' };
}
