// ── src/services/tokenVisibility.service.js ───────────────────

const mongoose = require('mongoose');
const Token = require('../models/token');

const VISIBLE = 2;

const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

function getTokenFootprintCells(token, cols, rows) {
  const col = Number(token.col ?? 0);
  const row = Number(token.row ?? 0);
  const size = Math.max(1, Number(token.sizeInCells ?? 1));

  const cells = [];

  for (let r = row; r < row + size; r += 1) {
    for (let c = col; c < col + size; c += 1) {
      if (c >= 0 && r >= 0 && c < cols && r < rows) {
        cells.push(r * cols + c);
      }
    }
  }

  return cells;
}

function isTokenInsideVisibleFog(token, fogGrid, cols, rows) {
  const cells = getTokenFootprintCells(token, cols, rows);

  return cells.some((index) => fogGrid[index] === VISIBLE);
}

async function getVisibleTokensForUser({
  campaignId,
  mapId,
  userId,
  isGM,
  fogPayload = null,
}) {
  const query = {
    campaignId: toObjectId(campaignId),
    mapId: toObjectId(mapId),
  };

  if (isGM) {
    return Token.find(query).lean();
  }

  const allTokens = await Token.find({
    ...query,
    isVisible: { $ne: false },
  }).lean();

  const fogGrid = fogPayload?.grid ?? [];
  const cols = fogPayload?.cols ?? 0;
  const rows = fogPayload?.rows ?? 0;

  return allTokens.filter((token) => {
    if (sameId(token.ownerId, userId)) {
      return true;
    }

    return isTokenInsideVisibleFog(token, fogGrid, cols, rows);
  });
}

module.exports = {
  getVisibleTokensForUser,
  isTokenInsideVisibleFog,
};