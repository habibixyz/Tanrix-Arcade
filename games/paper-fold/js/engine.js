/**
 * Pure Paper Fold mirror & collision math.
 */

export function mirrorOffsetFromCrease(offsetFromCrease) {
  return -offsetFromCrease;
}

/**
 * Checks whether a left-side shard and right-side shard are mirror-aligned
 * when the page is folded (foldProgress >= 0.88).
 */
export function checkMirrorCancel(leftShard, rightShard, foldProgress) {
  if (foldProgress < 0.88) return false;
  if (leftShard.side === rightShard.side) return false;
  if (leftShard.kind === rightShard.kind) return false;

  const dx = Math.abs(Math.abs(leftShard.offset) - Math.abs(rightShard.offset));
  const dy = Math.abs(leftShard.y - rightShard.y);
  return dx <= 28 && dy <= 28;
}
