/**
 * fog.service.js
 *
 * Backend authority for Fog of War.
 *
 * IMPORTANT:
 * - Fog belongs to a concrete map, not only to a campaign.
 * - All public methods accept mapId when possible.
 * - Legacy signatures are kept to avoid breaking older callers:
 *     recalculate(campaignId, playerTokens)
 *     reveal(campaignId, area)
 *     hide(campaignId, area)
 *     reset(campaignId)
 *     getGrid(campaignId)
 */

const Map = require('../models/Map');

// ─── Grid helpers ─────────────────────────────────────────────
const idx = (col, row, cols) => row * cols + col;
const createGrid = (cols, rows) => new Uint8Array(cols * rows).fill(0);
const inBounds = (col, row, cols, rows) =>
  col >= 0 && row >= 0 && col < cols && row < rows;

const toGrid = (buffer, cols, rows) => {
  const expected = cols * rows;
  if (!buffer) return createGrid(cols, rows);

  const source = new Uint8Array(buffer.buffer ?? buffer);
  if (source.length === expected) return new Uint8Array(source);

  // Defensive migration: avoid applying patches with wrong dimensions.
  const grid = createGrid(cols, rows);
  grid.set(source.slice(0, expected));
  return grid;
};

const mapQuery = (campaignId, mapId) => (
  mapId
    ? { _id: mapId, campaignId }
    : { campaignId, isActive: true }
);

const getMap = async (campaignId, mapId, projection = null) => {
  const map = await Map.findOne(mapQuery(campaignId, mapId), projection).lean();
  if (!map) throw new Error(mapId ? 'Map not found' : 'Active map not found');
  return map;
};

const getMapDoc = async (campaignId, mapId) => {
  const map = await Map.findOne(mapQuery(campaignId, mapId));
  if (!map) throw new Error(mapId ? 'Map not found' : 'Active map not found');
  return map;
};

const normalizeMapArg = (maybeMapId, fallback) => {
  if (maybeMapId && typeof maybeMapId === 'object' && !Array.isArray(maybeMapId)) {
    return { mapId: null, value: maybeMapId };
  }
  return { mapId: maybeMapId ?? null, value: fallback };
};

// ─── Legacy grid LOS ──────────────────────────────────────────
const hasLineOfSight = (obstacles, cols, x0, y0, x1, y1) => {
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1;
  let sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let cx = x0;
  let cy = y0;

  while (true) {
    if (cx === x1 && cy === y1) return true;
    if ((cx !== x0 || cy !== y0) && obstacles[idx(cx, cy, cols)] === 1) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; cx += sx; }
    if (e2 < dx)  { err += dx; cy += sy; }
  }
};

const computeFOV = (obstacles, cols, rows, originCol, originRow, radius) => {
  const visible = new Set();
  const minCol = Math.max(0, originCol - radius);
  const maxCol = Math.min(cols - 1, originCol + radius);
  const minRow = Math.max(0, originRow - radius);
  const maxRow = Math.min(rows - 1, originRow + radius);

  for (let r = minRow; r <= maxRow; r++) {
    for (let c = minCol; c <= maxCol; c++) {
      const dist = Math.sqrt((c - originCol) ** 2 + (r - originRow) ** 2);
      if (dist > radius) continue;
      if (hasLineOfSight(obstacles, cols, originCol, originRow, c, r)) {
        visible.add(idx(c, r, cols));
      }
    }
  }

  return visible;
};

// ─── Geometric LOS for walls/openings ─────────────────────────
const segIntersectT = (ax, ay, bx, by, cx, cy, dx, dy) => {
  const dxAB = bx - ax, dyAB = by - ay;
  const dxCD = dx - cx, dyCD = dy - cy;
  const denom = dxAB * dyCD - dyAB * dxCD;
  if (Math.abs(denom) < 1e-10) return -1;

  const dxAC = cx - ax, dyAC = cy - ay;
  const tAB = (dxAC * dyCD - dyAC * dxCD) / denom;
  const tCD = (dxAC * dyAB - dyAC * dxAB) / denom;

  if (tAB < 0 || tAB > 1 || tCD < 0 || tCD > 1) return -1;
  return tAB;
};

const openingBlocksVision = (opening) => {
  if (opening.blocksVision !== null && opening.blocksVision !== undefined) {
    return opening.blocksVision;
  }
  if (opening.type === 'window') return false;
  if (opening.type === 'door') return !opening.open;
  return true;
};

const buildVisionSegments = (walls = [], openings = []) => {
  const result = [];

  for (const wall of walls) {
    if (!wall.blocksVision) continue;

    const wallOpenings = openings
      .filter(o => o.wallId === wall.id)
      .sort((a, b) => a.t1 - b.t1);

    if (wallOpenings.length === 0) {
      result.push(wall);
      continue;
    }

    let cursor = 0;
    for (const op of wallOpenings) {
      if (op.t1 > cursor) {
        result.push({
          x1: wall.x1 + cursor * (wall.x2 - wall.x1),
          y1: wall.y1 + cursor * (wall.y2 - wall.y1),
          x2: wall.x1 + op.t1 * (wall.x2 - wall.x1),
          y2: wall.y1 + op.t1 * (wall.y2 - wall.y1),
        });
      }
      if (openingBlocksVision(op)) {
        result.push({
          x1: wall.x1 + op.t1 * (wall.x2 - wall.x1),
          y1: wall.y1 + op.t1 * (wall.y2 - wall.y1),
          x2: wall.x1 + op.t2 * (wall.x2 - wall.x1),
          y2: wall.y1 + op.t2 * (wall.y2 - wall.y1),
        });
      }
      cursor = op.t2;
    }

    if (cursor < 1) {
      result.push({
        x1: wall.x1 + cursor * (wall.x2 - wall.x1),
        y1: wall.y1 + cursor * (wall.y2 - wall.y1),
        x2: wall.x2,
        y2: wall.y2,
      });
    }
  }

  return result;
};

const hasLOSGeometric = (ox, oy, tx, ty, visionSegs) => {
  for (const seg of visionSegs) {
    const t = segIntersectT(ox, oy, tx, ty, seg.x1, seg.y1, seg.x2, seg.y2);
    if (t >= 0) return false;
  }
  return true;
};

// ─── Core recalculation ───────────────────────────────────────
const recalculateForMap = async (campaignId, mapId, playerTokens, layout) => {
  const map = await getMap(campaignId, mapId);
  const { cols, rows, walls = [], openings = [] } = map;
  const { cellW = map.cellSize ?? 64, cellH = map.cellSize ?? 64, offsetX = 0, offsetY = 0 } = layout ?? {};

  const prevGrid = toGrid(map.fogGrid, cols, rows);
  const newGrid = new Uint8Array(prevGrid);

  // Degrade currently visible cells to explored before recalculating current visibility.
  for (let i = 0; i < newGrid.length; i++) {
    if (newGrid[i] === 2) newGrid[i] = 1;
  }

  if (!playerTokens?.length) {
    // No player tokens on this map: all current visibility becomes explored.
  } else if (walls.length === 0) {
    const obstaclesBuf = toGrid(map.obstacles, cols, rows);
    for (const token of playerTokens) {
      if (token.col == null || token.row == null) continue;
      const visibleCells = computeFOV(
        obstaclesBuf,
        cols,
        rows,
        token.col,
        token.row,
        token.visionRadius ?? 6
      );
      for (const cellIdx of visibleCells) newGrid[cellIdx] = 2;
    }
  } else {
    const visionSegs = buildVisionSegments(walls, openings);

    for (const token of playerTokens) {
      if (token.col == null || token.row == null) continue;

      const originX = offsetX + (token.col + 0.5) * cellW;
      const originY = offsetY + (token.row + 0.5) * cellH;
      const radiusCells = token.visionRadius ?? 6;

      const minCol = Math.max(0, token.col - radiusCells);
      const maxCol = Math.min(cols - 1, token.col + radiusCells);
      const minRow = Math.max(0, token.row - radiusCells);
      const maxRow = Math.min(rows - 1, token.row + radiusCells);

      for (let r = minRow; r <= maxRow; r++) {
        for (let c = minCol; c <= maxCol; c++) {
          const dist = Math.sqrt((c - token.col) ** 2 + (r - token.row) ** 2);
          if (dist > radiusCells) continue;

          const tx = offsetX + (c + 0.5) * cellW;
          const ty = offsetY + (r + 0.5) * cellH;

          if (hasLOSGeometric(originX, originY, tx, ty, visionSegs)) {
            newGrid[idx(c, r, cols)] = 2;
          }
        }
      }
    }
  }

  const changed = [];
  const values = [];
  for (let i = 0; i < newGrid.length; i++) {
    if (newGrid[i] !== prevGrid[i]) {
      changed.push(i);
      values.push(newGrid[i]);
    }
  }

  if (changed.length > 0) {
    await Map.updateOne(mapQuery(campaignId, map._id), { $set: { fogGrid: Buffer.from(newGrid) } });
  }
console.log('[FOG DEBUG]', {
  mapId,
  playerTokens: playerTokens.map(t => ({
    name: t.name,
    visionRadius: t.visionRadius,
    isPlayerToken: t.isPlayerToken,
    col: t.col,
    row: t.row,
  })),
});

console.log('[FOG DEBUG RESULT]', {
  mapId: map._id.toString(),
  cols,
  rows,
  walls: walls.length,
  openings: openings.length,
  tokens: playerTokens.map(t => ({
    name: t.name,
    col: t.col,
    row: t.row,
    visionRadius: t.visionRadius,
    isPlayerToken: t.isPlayerToken,
    isVisible: t.isVisible,
  })),
  changed: changed.length,
  visibleCells: Array.from(newGrid).filter(v => v === 2).length,
  exploredCells: Array.from(newGrid).filter(v => v === 1).length,
});

  return {
    mapId: map._id.toString(),
    cols,
    rows,
    grid: Array.from(newGrid),
    changed,
    values,
  };
};

// ─── Public API ───────────────────────────────────────────────
exports.recalculate = async (campaignId, mapIdOrTokens, maybeTokens) => {
  const isLegacy = Array.isArray(mapIdOrTokens);
  const mapId = isLegacy ? null : mapIdOrTokens;
  const playerTokens = isLegacy ? mapIdOrTokens : maybeTokens;
  return recalculateForMap(campaignId, mapId, playerTokens ?? []);
};

exports.recalculateWithWalls = async (campaignId, mapIdOrTokens, tokensOrLayout, maybeLayout) => {
  const isLegacy = Array.isArray(mapIdOrTokens);
  const mapId = isLegacy ? null : mapIdOrTokens;
  const playerTokens = isLegacy ? mapIdOrTokens : tokensOrLayout;
  const layout = isLegacy ? tokensOrLayout : maybeLayout;
  return recalculateForMap(campaignId, mapId, playerTokens ?? [], layout);
};

exports.reveal = async (campaignId, mapIdOrArea, maybeArea) => {
  const { mapId, value: area } = normalizeMapArg(mapIdOrArea, maybeArea);
  const map = await getMapDoc(campaignId, mapId);

  const { cols, rows } = map;
  const grid = toGrid(map.fogGrid, cols, rows);
  const changed = [];
  const values = [];

  for (let r = area.row; r < area.row + area.height; r++) {
    for (let c = area.col; c < area.col + area.width; c++) {
      if (!inBounds(c, r, cols, rows)) continue;
      const i = idx(c, r, cols);
      if (grid[i] !== 2) {
        grid[i] = 2;
        changed.push(i);
        values.push(2);
      }
    }
  }

  if (changed.length > 0) {
    await Map.updateOne(mapQuery(campaignId, map._id), { $set: { fogGrid: Buffer.from(grid) } });
  }

  return { mapId: map._id.toString(), changed, values };
};

exports.hide = async (campaignId, mapIdOrArea, maybeArea) => {
  const { mapId, value: area } = normalizeMapArg(mapIdOrArea, maybeArea);
  const map = await getMapDoc(campaignId, mapId);

  const { cols, rows } = map;
  const grid = toGrid(map.fogGrid, cols, rows);
  const changed = [];
  const values = [];

  for (let r = area.row; r < area.row + area.height; r++) {
    for (let c = area.col; c < area.col + area.width; c++) {
      if (!inBounds(c, r, cols, rows)) continue;
      const i = idx(c, r, cols);
      if (grid[i] !== 0) {
        grid[i] = 0;
        changed.push(i);
        values.push(0);
      }
    }
  }

  if (changed.length > 0) {
    await Map.updateOne(mapQuery(campaignId, map._id), { $set: { fogGrid: Buffer.from(grid) } });
  }

  return { mapId: map._id.toString(), changed, values };
};

exports.reset = async (campaignId, mapId = null) => {
  const map = await getMap(campaignId, mapId, 'cols rows');
  const blank = Buffer.from(createGrid(map.cols, map.rows));
  await Map.updateOne(mapQuery(campaignId, map._id), { $set: { fogGrid: blank } });

  return {
    mapId: map._id.toString(),
    reset: true,
    total: map.cols * map.rows,
    cols: map.cols,
    rows: map.rows,
    grid: Array.from(blank),
  };
};

exports.getGrid = async (campaignId, mapId = null) => {
  const map = await getMap(campaignId, mapId, 'fogGrid cols rows');
  return {
    mapId: map._id.toString(),
    cols: map.cols,
    rows: map.rows,
    grid: Array.from(toGrid(map.fogGrid, map.cols, map.rows)),
  };
};

exports.applyPatch = async (campaignId, mapIdOrChanged, changedOrValues, maybeValues) => {
  const legacy = Array.isArray(mapIdOrChanged);
  const mapId = legacy ? null : mapIdOrChanged;
  const changed = legacy ? mapIdOrChanged : changedOrValues;
  const values = legacy ? changedOrValues : maybeValues;

  const map = await getMapDoc(campaignId, mapId);
  const grid = toGrid(map.fogGrid, map.cols, map.rows);

  for (let i = 0; i < changed.length; i++) {
    const cellIdx = changed[i];
    if (cellIdx < 0 || cellIdx >= grid.length) continue;
    grid[cellIdx] = values[i];
  }

  await Map.updateOne(mapQuery(campaignId, map._id), { $set: { fogGrid: Buffer.from(grid) } });

  return {
    mapId: map._id.toString(),
    changed,
    values,
  };
};
