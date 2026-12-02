// ── src/game/tokens/tokenCollision.js ──────────────────────────

export function getTokenSize(token) {
  return Math.max(1, Number(token?.sizeInCells ?? token?.size ?? 1));
}

export function rangesOverlap(aStart, aSize, bStart, bSize) {
  return aStart < bStart + bSize && aStart + aSize > bStart;
}

export function tokensOverlap(a, b) {
  const aCol = Number(a.col ?? 0);
  const aRow = Number(a.row ?? 0);
  const aSize = getTokenSize(a);

  const bCol = Number(b.col ?? 0);
  const bRow = Number(b.row ?? 0);
  const bSize = getTokenSize(b);

  return (
    rangesOverlap(aCol, aSize, bCol, bSize) &&
    rangesOverlap(aRow, aSize, bRow, bSize)
  );
}

export function findBlockingToken({
  tokenId,
  col,
  row,
  sizeInCells = 1,
  tokens = {},
}) {
  const movingToken = {
    _id: tokenId,
    col,
    row,
    sizeInCells,
  };

  return Object.values(tokens).find((token) => {
    if (!token) return false;
    if (String(token._id) === String(tokenId)) return false;
    if (token.blocksMovement === false) return false;

    return tokensOverlap(movingToken, token);
  }) ?? null;
}

export function getTokenCollisionPreview({
  token,
  col,
  row,
  tokens,
}) {
  if (!token) {
    return null;
  }

  const blockingToken = findBlockingToken({
    tokenId: token._id,
    col,
    row,
    sizeInCells: getTokenSize(token),
    tokens,
  });

  return {
    tokenId: token._id,
    col,
    row,
    sizeInCells: getTokenSize(token),
    valid: !blockingToken,
    blockingTokenId: blockingToken?._id ?? null,
  };
}