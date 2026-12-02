// ── src/services/token.collision.service.js ─────────────────────

const Token = require('../models/Token');

function rangesOverlap(aStart, aSize, bStart, bSize) {
  return aStart < bStart + bSize && aStart + aSize > bStart;
}

function tokensOverlap(a, b) {
  const aCol = Number(a.col ?? a.x ?? 0);
  const aRow = Number(a.row ?? a.y ?? 0);
  const aSize = Number(a.size ?? 1);

  const bCol = Number(b.col ?? b.x ?? 0);
  const bRow = Number(b.row ?? b.y ?? 0);
  const bSize = Number(b.size ?? 1);

  return (
    rangesOverlap(aCol, aSize, bCol, bSize) &&
    rangesOverlap(aRow, aSize, bRow, bSize)
  );
}

async function findBlockingToken({
  campaignId,
  mapId,
  tokenId,
  col,
  row,
  size = 1,
}) {
  const tokens = await Token.find({
    campaignId,
    mapId,
    _id: { $ne: tokenId },
  }).lean();

  const movingToken = {
    col,
    row,
    size,
  };

  return tokens.find((token) => {
    if (token.blocksMovement === false) return false;
    return tokensOverlap(movingToken, token);
  });
}

async function canMoveTokenTo(payload) {
  const blockingToken = await findBlockingToken(payload);

  return {
    allowed: !blockingToken,
    blockingToken,
  };
}

module.exports = {
  tokensOverlap,
  findBlockingToken,
  canMoveTokenTo,
};