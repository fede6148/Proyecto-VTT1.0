// ── src/game/vision/vision.service.js ─────────────────────────

const mongoose = require('mongoose');
const Map = require('../../models/Map');
const Token = require('../../models/token');
const playerFogService = require('../../services/playerFog.service');

const {
  createGrid,
  toGrid,
  diffGrid,
  revealRect,
  computeTokenVision,
} = require('./fog.engine');

const normalizeName = (value = '') =>
  String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const isWaitingRoomMap = (map) => {
  const name = normalizeName(map?.name);
  return name.includes('sala de espera') || name.includes('waiting room');
};

const toObjectId = (value) => new mongoose.Types.ObjectId(String(value));

async function getMap(campaignId, mapId) {
  const map = await Map.findOne({
    _id: toObjectId(mapId),
    campaignId: toObjectId(campaignId),
  }).lean();

  if (!map) throw new Error('Map not found');

  return map;
}

async function saveGrid(mapId, grid) {
  await Map.updateOne(
    { _id: toObjectId(mapId) },
    { $set: { fogGrid: Buffer.from(grid) } }
  );
}

function makePayload(map, grid, changed = [], values = []) {
  return {
    mapId: map._id.toString(),
    cols: map.cols,
    rows: map.rows,
    grid: Array.from(grid),
    changed,
    values,
  };
}

async function syncFog(campaignId, mapId) {
  const map = await getMap(campaignId, mapId);
  const grid = toGrid(map.fogGrid, map.cols, map.rows);

  return makePayload(map, grid);
}

async function resetFog(campaignId, mapId) {
  const map = await getMap(campaignId, mapId);
  const grid = createGrid(map.cols, map.rows, 0);

  await saveGrid(map._id, grid);

  // Nota:
  // Esto resetea el fog global del mapa.
  // La limpieza de PlayerFog por jugador se manejará desde sockets/controlador GM,
  // para no borrar memorias individuales accidentalmente desde una llamada global.

  return makePayload(map, grid, Array.from(grid.keys()), Array.from(grid));
}

async function revealAll(campaignId, mapId) {
  const map = await getMap(campaignId, mapId);
  const grid = createGrid(map.cols, map.rows, 2);

  await saveGrid(map._id, grid);

  return makePayload(map, grid, Array.from(grid.keys()), Array.from(grid));
}

async function hideAll(campaignId, mapId) {
  return resetFog(campaignId, mapId);
}

async function revealArea(campaignId, mapId, area) {
  const map = await getMap(campaignId, mapId);
  const prev = toGrid(map.fogGrid, map.cols, map.rows);

  const next = revealRect(prev, area, map.cols, map.rows, 2);
  const { changed, values } = diffGrid(prev, next);

  if (changed.length > 0) {
    await saveGrid(map._id, next);
  }

  return makePayload(map, next, changed, values);
}

async function hideArea(campaignId, mapId, area) {
  const map = await getMap(campaignId, mapId);
  const prev = toGrid(map.fogGrid, map.cols, map.rows);

  const next = revealRect(prev, area, map.cols, map.rows, 0);
  const { changed, values } = diffGrid(prev, next);

  if (changed.length > 0) {
    await saveGrid(map._id, next);
  }

  return makePayload(map, next, changed, values);
}

/**
 * Convierte la visión runtime del jugador en grilla final:
 *
 * MongoDB guarda:
 * 0 = oculto
 * 1 = explorado
 *
 * Runtime agrega:
 * 2 = visible actual
 */
async function buildPlayerFogGrid({
  campaignId,
  mapId,
  ownerId,
  cols,
  rows,
  visibleGrid,
}) {
  const exploredGrid = await playerFogService.markExploredCells({
    campaignId,
    mapId,
    ownerId,
    cols,
    rows,
    visibleGrid,
  });

  return visibleGrid.map((cell, index) => {
    if (cell === playerFogService.VISIBLE) {
      return playerFogService.VISIBLE;
    }

    if (exploredGrid[index] === playerFogService.EXPLORED) {
      return playerFogService.EXPLORED;
    }

    return playerFogService.HIDDEN;
  });
}

/**
 * Recalcula visión por tokens.
 *
 * Modo GM/global:
 * - persist: true
 * - usa map.fogGrid
 * - guarda en Map.fogGrid
 *
 * Modo jugador:
 * - persist: false
 * - usa PlayerFog en MongoDB
 * - NO escribe map.fogGrid global
 * - guarda solamente explorado persistente
 * - visible actual se calcula en runtime
 */
async function recalculateForTokens(campaignId, mapId, options = {}) {
  const { ownerId = null, persist = true } = options;

  const map = await getMap(campaignId, mapId);

  if (isWaitingRoomMap(map)) {
    return revealAll(campaignId, mapId);
  }

  let tokens;

if (ownerId) {
  // Modo jugador:
  // Todo token controlado por el jugador revela fog:
  // - Personaje jugador principal
  // - NPC asignado
  tokens = await Token.find({
    campaignId: toObjectId(campaignId),
    mapId: toObjectId(mapId),
    isVisible: { $ne: false },
    ownerId: {
      $in: [
        ownerId,
        String(ownerId),
        toObjectId(ownerId),
      ],
    },
  }).lean();

} else {
    // Modo GM/global:
    // mantiene el comportamiento original:
    // sólo player tokens alimentan el fog global.
    tokens = await Token.find({
      campaignId: toObjectId(campaignId),
      mapId: toObjectId(mapId),
      isPlayerToken: true,
      isVisible: { $ne: false },
    }).lean();
  }

  // ── GM / fog global persistente ─────────────────────────────
  if (persist) {
    const prev = toGrid(map.fogGrid, map.cols, map.rows);

    const next = computeTokenVision({
      currentGrid: prev,
      tokens,
      cols: map.cols,
      rows: map.rows,
      walls: map.walls ?? [],
      openings: map.openings ?? [],
      cellSize: map.cellSize ?? 64,
      gridFeet: map.settings?.gridFeet ?? map.gridFeet ?? 5,
    });

    const { changed, values } = diffGrid(prev, next);

    if (changed.length > 0) {
      await saveGrid(map._id, next);
    }

    return makePayload(map, next, changed, values);
  }

  // ── Jugador / fog persistente por ownerId ───────────────────
  if (!ownerId) {
    throw new Error('ownerId is required when persist is false');
  }

  const emptyRuntimeGrid = createGrid(map.cols, map.rows, 0);

  const visibleGrid = computeTokenVision({
    currentGrid: emptyRuntimeGrid,
    tokens,
    cols: map.cols,
    rows: map.rows,
    walls: map.walls ?? [],
    openings: map.openings ?? [],
    cellSize: map.cellSize ?? 64,
    gridFeet: map.settings?.gridFeet ?? map.gridFeet ?? 5,
  });

  const finalGrid = await buildPlayerFogGrid({
    campaignId,
    mapId,
    ownerId,
    cols: map.cols,
    rows: map.rows,
    visibleGrid,
  });

  return makePayload(
    map,
    finalGrid,
    Array.from(finalGrid.keys()),
    Array.from(finalGrid)
  );
}

module.exports = {
  syncFog,
  resetFog,
  revealAll,
  hideAll,
  revealArea,
  hideArea,
  recalculateForTokens,
  isWaitingRoomMap,
};