// ── src/game/vision/fog.engine.js ─────────────────────────────

const idx = (col, row, cols) => row * cols + col;

const inBounds = (col, row, cols, rows) =>
  col >= 0 && row >= 0 && col < cols && row < rows;

const createGrid = (cols, rows, value = 0) =>
  new Uint8Array(cols * rows).fill(value);

const toGrid = (buffer, cols, rows) => {
  const expected = cols * rows;

  if (!buffer) return createGrid(cols, rows, 0);

  const source = Buffer.isBuffer(buffer)
    ? new Uint8Array(buffer)
    : new Uint8Array(buffer.buffer ?? buffer);

  if (source.length === expected) return new Uint8Array(source);

  const grid = createGrid(cols, rows, 0);
  grid.set(source.slice(0, expected));
  return grid;
};

const cellsInRadius = (originCol, originRow, radius, cols, rows) => {
  const cells = [];
  const safeRadius = Math.max(0, Number(radius) || 0);
  const bounds = Math.ceil(safeRadius);

  for (let row = originRow - bounds; row <= originRow + bounds; row += 1) {
    for (let col = originCol - bounds; col <= originCol + bounds; col += 1) {
      if (!inBounds(col, row, cols, rows)) continue;

      const dist = Math.sqrt((col - originCol) ** 2 + (row - originRow) ** 2);
      if (dist <= safeRadius) cells.push({ col, row });
    }
  }

  return cells;
};

function normalizeVisibleToExplored(grid) {
  const next = new Uint8Array(grid);

  for (let i = 0; i < next.length; i++) {
    if (next[i] === 2) next[i] = 1;
  }

  return next;
}

function revealCells(grid, cells, cols, value = 2) {
  const next = new Uint8Array(grid);

  for (const cell of cells) {
    next[idx(cell.col, cell.row, cols)] = value;
  }

  return next;
}

function revealRect(grid, rect, cols, rows, value = 2) {
  const next = new Uint8Array(grid);

  const startCol = Math.max(0, rect.col ?? 0);
  const startRow = Math.max(0, rect.row ?? 0);
  const endCol = Math.min(cols, startCol + (rect.width ?? 1));
  const endRow = Math.min(rows, startRow + (rect.height ?? 1));

  for (let row = startRow; row < endRow; row++) {
    for (let col = startCol; col < endCol; col++) {
      next[idx(col, row, cols)] = value;
    }
  }

  return next;
}

function diffGrid(prev, next) {
  const changed = [];
  const values = [];

  for (let i = 0; i < next.length; i++) {
    if (prev[i] !== next[i]) {
      changed.push(i);
      values.push(next[i]);
    }
  }

  return { changed, values };
}

const DEFAULT_CELL_SIZE = 64;
const DEFAULT_GRID_FEET = 5;

const clampToFiveFeet = (value) => {
  const n = Number(value);

  if (!Number.isFinite(n) || n <= 0) return 0;

  return Math.round(n / 5) * 5;
};

const getTokenVisionRangeFeet = (token, gridFeet = DEFAULT_GRID_FEET) => {
  if (token.visionRangeFeet !== undefined && token.visionRangeFeet !== null) {
    return clampToFiveFeet(token.visionRangeFeet);
  }

  // Compatibilidad con tokens anteriores: visionRadius estaba en celdas.
  const legacyRadius = Number(token.visionRadius ?? 6);
  const feetPerCell = Number(gridFeet) > 0 ? Number(gridFeet) : DEFAULT_GRID_FEET;

  if (!Number.isFinite(legacyRadius) || legacyRadius <= 0) return 0;

  return clampToFiveFeet(legacyRadius * feetPerCell);
};

const getTokenVisionRadiusCells = (token, gridFeet = DEFAULT_GRID_FEET) => {
  const feetPerCell = Number(gridFeet) > 0 ? Number(gridFeet) : DEFAULT_GRID_FEET;
  const rangeFeet = getTokenVisionRangeFeet(token, feetPerCell);

  if (rangeFeet <= 0) return 0;

  return rangeFeet / feetPerCell;
};

const getWallId = (wall) => String(wall?.id ?? wall?._id ?? '');

const getOpeningWallId = (opening) => String(opening?.wallId ?? '');

const isVisionOpenOpening = (opening = {}) => {
  if (opening.blocksVision === false) return true;
  if (opening.blocksVision === true) return false;

  if (opening.type === 'window') return true;
  if (opening.type === 'door') return Boolean(opening.open);

  return false;
};

const pointParamOnSegment = (px, py, wall) => {
  const x1 = Number(wall.x1 ?? 0);
  const y1 = Number(wall.y1 ?? 0);
  const x2 = Number(wall.x2 ?? 0);
  const y2 = Number(wall.y2 ?? 0);

  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;

  if (lenSq <= 0) return 0;

  return ((px - x1) * dx + (py - y1) * dy) / lenSq;
};

const segmentIntersection = (a, b, c, d) => {
  const r = {
    x: b.x - a.x,
    y: b.y - a.y,
  };

  const s = {
    x: d.x - c.x,
    y: d.y - c.y,
  };

  const denom = r.x * s.y - r.y * s.x;

  if (Math.abs(denom) < 1e-9) return null;

  const qp = {
    x: c.x - a.x,
    y: c.y - a.y,
  };

  const t = (qp.x * s.y - qp.y * s.x) / denom;
  const u = (qp.x * r.y - qp.y * r.x) / denom;

  if (t <= 0.001 || t >= 0.999) return null;
  if (u < 0 || u > 1) return null;

  return {
    x: a.x + t * r.x,
    y: a.y + t * r.y,
    t,
    u,
  };
};

const getVisionBlockingWalls = (walls = []) => {
  return (walls ?? []).filter((wall) => {
    if (!wall) return false;
    if (wall.blocksVision === false) return false;

    return (
      Number.isFinite(Number(wall.x1)) &&
      Number.isFinite(Number(wall.y1)) &&
      Number.isFinite(Number(wall.x2)) &&
      Number.isFinite(Number(wall.y2))
    );
  });
};

const isIntersectionInsideOpenVisionOpening = (wall, hit, openings = []) => {
  const wallId = getWallId(wall);
  if (!wallId) return false;

  const t = pointParamOnSegment(hit.x, hit.y, wall);

  return (openings ?? []).some((opening) => {
    if (getOpeningWallId(opening) !== wallId) return false;
    if (!isVisionOpenOpening(opening)) return false;

    const t1 = Math.min(
      Number(opening.t1 ?? 0),
      Number(opening.t2 ?? 0)
    );

    const t2 = Math.max(
      Number(opening.t1 ?? 0),
      Number(opening.t2 ?? 0)
    );

    return t >= t1 - 0.002 && t <= t2 + 0.002;
  });
};

const hasLineOfSight = ({
  from,
  to,
  walls = [],
  openings = [],
}) => {
  const blockingWalls = getVisionBlockingWalls(walls);

  if (!blockingWalls.length) return true;

  for (const wall of blockingWalls) {
    const hit = segmentIntersection(
      from,
      to,
      { x: Number(wall.x1), y: Number(wall.y1) },
      { x: Number(wall.x2), y: Number(wall.y2) }
    );

    if (!hit) continue;

    if (isIntersectionInsideOpenVisionOpening(wall, hit, openings)) {
      continue;
    }

    return false;
  }

  return true;
};

const cellCenterToWorld = (col, row, cellSize = DEFAULT_CELL_SIZE) => ({
  x: (Number(col) + 0.5) * cellSize,
  y: (Number(row) + 0.5) * cellSize,
});

function computeTokenVision({
  currentGrid,
  tokens,
  cols,
  rows,
  walls = [],
  openings = [],
  cellSize = DEFAULT_CELL_SIZE,
  gridFeet = DEFAULT_GRID_FEET,
}) {
  let next = normalizeVisibleToExplored(currentGrid);

  for (const token of tokens) {
    if (token.col == null || token.row == null) continue;
    if (token.visionEnabled === false) continue;

    const radius = getTokenVisionRadiusCells(token, gridFeet);
    if (!Number.isFinite(radius) || radius <= 0) continue;

    const originCol = Number(token.col);
    const originRow = Number(token.row);
    const origin = cellCenterToWorld(originCol, originRow, cellSize);

    const cells = cellsInRadius(
      originCol,
      originRow,
      radius,
      cols,
      rows
    ).filter((cell) => {
      if (cell.col === originCol && cell.row === originRow) return true;

      return hasLineOfSight({
        from: origin,
        to: cellCenterToWorld(cell.col, cell.row, cellSize),
        walls,
        openings,
      });
    });

    next = revealCells(next, cells, cols, 2);
  }

  return next;
}

module.exports = {
  idx,
  inBounds,
  createGrid,
  toGrid,
  diffGrid,
  revealRect,
  computeTokenVision,
  hasLineOfSight,
  getTokenVisionRangeFeet,
  getTokenVisionRadiusCells,
};