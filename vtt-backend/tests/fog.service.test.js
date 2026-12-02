const idx = (col, row, cols) => row * cols + col;

const hasLineOfSight = (obstacles, cols, x0, y0, x1, y1) => {
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  let sx = x0 < x1 ? 1 : -1;
  let sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let cx = x0, cy = y0;
  while (true) {
    if (cx === x1 && cy === y1) return true;
    if ((cx !== x0 || cy !== y0) && obstacles[idx(cx, cy, cols)] === 1) return false;
    const e2 = 2 * err;
    if (e2 > -dy) { err -= dy; cx += sx; }
    if (e2 <  dx) { err += dx; cy += sy; }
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
      if (hasLineOfSight(obstacles, cols, originCol, originRow, c, r))
        visible.add(idx(c, r, cols));
    }
  }
  return visible;
};

const makeGrid = (cols, rows, walls) => {
  walls = walls || [];
  const g = new Uint8Array(cols * rows).fill(0);
  walls.forEach(([c, r]) => { g[idx(c, r, cols)] = 1; });
  return g;
};

describe('hasLineOfSight — mapa abierto', () => {
  const cols = 5, rows = 5;
  const grid = makeGrid(cols, rows);

  it('ve la celda propia', () => {
    expect(hasLineOfSight(grid, cols, 2, 2, 2, 2)).toBe(true);
  });
  it('ve celdas adyacentes en las 4 direcciones', () => {
    expect(hasLineOfSight(grid, cols, 2, 2, 3, 2)).toBe(true);
    expect(hasLineOfSight(grid, cols, 2, 2, 1, 2)).toBe(true);
    expect(hasLineOfSight(grid, cols, 2, 2, 2, 3)).toBe(true);
    expect(hasLineOfSight(grid, cols, 2, 2, 2, 1)).toBe(true);
  });
  it('ve celdas en diagonal', () => {
    expect(hasLineOfSight(grid, cols, 0, 0, 4, 4)).toBe(true);
    expect(hasLineOfSight(grid, cols, 4, 0, 0, 4)).toBe(true);
  });
});

describe('hasLineOfSight — pared horizontal bloquea', () => {
  // [O][ ][ ][X][ ][ ][ ]  fila única
  const cols = 7, rows = 1;
  const grid = makeGrid(cols, rows, [[3, 0]]);

  it('ve celdas antes de la pared', () => {
    expect(hasLineOfSight(grid, cols, 0, 0, 1, 0)).toBe(true);
    expect(hasLineOfSight(grid, cols, 0, 0, 2, 0)).toBe(true);
  });
  it('NO ve celdas detrás de la pared', () => {
    expect(hasLineOfSight(grid, cols, 0, 0, 4, 0)).toBe(false);
    expect(hasLineOfSight(grid, cols, 0, 0, 6, 0)).toBe(false);
  });
});

describe('hasLineOfSight — pared vertical bloquea', () => {
  // col=3 completa en un mapa 7x7
  const cols = 7, rows = 7;
  const walls = [[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[3,6]];
  const grid  = makeGrid(cols, rows, walls);

  it('ve celdas en el mismo lado', () => {
    expect(hasLineOfSight(grid, cols, 1, 3, 0, 3)).toBe(true);
    expect(hasLineOfSight(grid, cols, 1, 3, 2, 3)).toBe(true);
  });
  it('NO ve celdas al otro lado de la pared vertical', () => {
    expect(hasLineOfSight(grid, cols, 1, 3, 4, 3)).toBe(false);
    expect(hasLineOfSight(grid, cols, 1, 3, 6, 3)).toBe(false);
  });
});

describe('hasLineOfSight — pilar central crea sombra', () => {
  // [O][ ][ ][X][ ][ ][ ]  row 3, pilar en (3,3)
  const cols = 7, rows = 7;
  const grid = makeGrid(cols, rows, [[3, 3]]);

  it('ve celdas antes del pilar', () => {
    expect(hasLineOfSight(grid, cols, 0, 3, 1, 3)).toBe(true);
    expect(hasLineOfSight(grid, cols, 0, 3, 2, 3)).toBe(true);
  });
  it('NO ve celdas directamente detrás del pilar', () => {
    expect(hasLineOfSight(grid, cols, 0, 3, 4, 3)).toBe(false);
    expect(hasLineOfSight(grid, cols, 0, 3, 6, 3)).toBe(false);
  });
  it('sí ve celdas en diagonal alrededor del pilar', () => {
    expect(hasLineOfSight(grid, cols, 0, 3, 4, 2)).toBe(true);
    expect(hasLineOfSight(grid, cols, 0, 3, 4, 4)).toBe(true);
  });
});

describe('computeFOV — mapa abierto', () => {
  const cols = 9, rows = 9;
  const grid = makeGrid(cols, rows);

  it('radio 0: solo ve su propia celda', () => {
    const v = computeFOV(grid, cols, rows, 4, 4, 0);
    expect(v.size).toBe(1);
    expect(v.has(idx(4, 4, cols))).toBe(true);
  });
  it('radio 3: el origen y celdas cardinales son visibles', () => {
    const v = computeFOV(grid, cols, rows, 4, 4, 3);
    expect(v.has(idx(4, 4, cols))).toBe(true);
    expect(v.has(idx(7, 4, cols))).toBe(true);
    expect(v.has(idx(1, 4, cols))).toBe(true);
  });
  it('NO incluye celdas fuera del radio', () => {
    const v = computeFOV(grid, cols, rows, 4, 4, 2);
    expect(v.has(idx(0, 0, cols))).toBe(false);
  });
});

describe('computeFOV — pared vertical bloquea lado derecho', () => {
  const cols = 7, rows = 7;
  const walls = [[3,0],[3,1],[3,2],[3,3],[3,4],[3,5],[3,6]];
  const grid  = makeGrid(cols, rows, walls);

  it('ve celdas en el mismo lado que el origen', () => {
    const v = computeFOV(grid, cols, rows, 1, 3, 4);
    expect(v.has(idx(0, 3, cols))).toBe(true);
    expect(v.has(idx(2, 3, cols))).toBe(true);
  });
  it('NO ve celdas al otro lado de la pared', () => {
    const v = computeFOV(grid, cols, rows, 1, 3, 6);
    expect(v.has(idx(4, 3, cols))).toBe(false);
    expect(v.has(idx(6, 3, cols))).toBe(false);
  });
});

describe('computeFOV — origen en esquina', () => {
  const cols = 5, rows = 5;
  const grid = makeGrid(cols, rows);

  it('no genera índices fuera de los límites', () => {
    const v = computeFOV(grid, cols, rows, 0, 0, 10);
    for (const i of v) {
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(cols * rows);
    }
  });
  it('ve toda la grilla con radio suficiente', () => {
    const v = computeFOV(grid, cols, rows, 0, 0, 10);
    expect(v.size).toBe(cols * rows);
  });
});