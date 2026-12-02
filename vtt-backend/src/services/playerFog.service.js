// ── src/services/playerFog.service.js ──────────────────────────

const PlayerFog = require('../models/PlayerFog');

const HIDDEN = 0;
const EXPLORED = 1;
const VISIBLE = 2;

function createEmptyGrid(cols, rows) {
  return new Array(cols * rows).fill(HIDDEN);
}

function normalizeGrid(grid, cols, rows) {
  const size = cols * rows;
  const normalized = Array.isArray(grid) ? [...grid] : [];

  if (normalized.length > size) {
    return normalized.slice(0, size);
  }

  while (normalized.length < size) {
    normalized.push(HIDDEN);
  }

  return normalized.map((cell) => {
    if (cell === EXPLORED || cell === VISIBLE) return EXPLORED;
    return HIDDEN;
  });
}

async function getOrCreatePlayerFog({ campaignId, mapId, ownerId, cols, rows }) {
  let fog = await PlayerFog.findOne({
    campaignId,
    mapId,
    ownerId,
  });

  if (!fog) {
    fog = await PlayerFog.create({
      campaignId,
      mapId,
      ownerId,
      cols,
      rows,
      grid: createEmptyGrid(cols, rows),
    });

    return fog;
  }

  const expectedSize = cols * rows;
  const needsResize =
    fog.cols !== cols ||
    fog.rows !== rows ||
    !Array.isArray(fog.grid) ||
    fog.grid.length !== expectedSize;

  if (needsResize) {
    fog.cols = cols;
    fog.rows = rows;
    fog.grid = normalizeGrid(fog.grid, cols, rows);
    await fog.save();
  }

  return fog;
}

async function getPlayerFogGrid({ campaignId, mapId, ownerId, cols, rows }) {
  const fog = await getOrCreatePlayerFog({
    campaignId,
    mapId,
    ownerId,
    cols,
    rows,
  });

  return fog.grid;
}

async function savePlayerFogGrid({
  campaignId,
  mapId,
  ownerId,
  cols,
  rows,
  grid,
}) {
  const normalizedGrid = normalizeGrid(grid, cols, rows);

  const fog = await PlayerFog.findOneAndUpdate(
    {
      campaignId,
      mapId,
      ownerId,
    },
    {
      $set: {
        cols,
        rows,
        grid: normalizedGrid,
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  return fog;
}

async function markExploredCells({
  campaignId,
  mapId,
  ownerId,
  cols,
  rows,
  visibleGrid,
}) {
  const fog = await getOrCreatePlayerFog({
    campaignId,
    mapId,
    ownerId,
    cols,
    rows,
  });

  const currentGrid = normalizeGrid(fog.grid, cols, rows);
  const nextGrid = [...currentGrid];

  for (let i = 0; i < visibleGrid.length; i += 1) {
    if (visibleGrid[i] === VISIBLE || visibleGrid[i] === EXPLORED) {
      nextGrid[i] = EXPLORED;
    }
  }

  fog.grid = nextGrid;
  await fog.save();

  return fog.grid;
}

async function resetPlayerFog({ campaignId, mapId, ownerId, cols, rows }) {
  const fog = await PlayerFog.findOneAndUpdate(
    {
      campaignId,
      mapId,
      ownerId,
    },
    {
      $set: {
        cols,
        rows,
        grid: createEmptyGrid(cols, rows),
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );

  return fog;
}

async function deletePlayerFogForMap({ campaignId, mapId }) {
  return PlayerFog.deleteMany({
    campaignId,
    mapId,
  });
}

module.exports = {
  HIDDEN,
  EXPLORED,
  VISIBLE,

  createEmptyGrid,
  normalizeGrid,

  getOrCreatePlayerFog,
  getPlayerFogGrid,
  savePlayerFogGrid,
  markExploredCells,
  resetPlayerFog,
  deletePlayerFogForMap,
};