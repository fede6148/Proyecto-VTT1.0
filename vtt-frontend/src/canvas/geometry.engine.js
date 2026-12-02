// ── src/canvas/geometry.engine.js ─────────────────────────────
/**
 * Primitivas geométricas puras.
 * Sin dependencias externas, sin estado, sin efectos secundarios.
 *
 * Todo el sistema de colisiones, FOV y movimiento depende de este módulo.
 * Las funciones trabajan en coordenadas píxeles-mundo (pre-cámara).
 */

// ─── Intersección segmento/segmento ──────────────────────────
/**
 * Calcula la intersección entre dos segmentos A→B y C→D.
 *
 * Retorna null si no se intersectan.
 * Retorna { x, y, tAB, tCD } donde:
 *   tAB = parámetro sobre AB (0=A, 1=B)
 *   tCD = parámetro sobre CD (0=C, 1=D)
 *
 * Usado por: CollisionEngine, FOVEngine, WallEditor
 */
export const segmentIntersect = (ax, ay, bx, by, cx, cy, dx, dy) => {
  const dxAB = bx - ax;
  const dyAB = by - ay;
  const dxCD = dx - cx;
  const dyCD = dy - cy;

  const denom = dxAB * dyCD - dyAB * dxCD;

  // Segmentos paralelos o colineales
  if (Math.abs(denom) < 1e-10) return null;

  const dxAC = cx - ax;
  const dyAC = cy - ay;

  const tAB = (dxAC * dyCD - dyAC * dxCD) / denom;
  const tCD = (dxAC * dyAB - dyAC * dxAB) / denom;

  // Solo intersectan si ambos parámetros están en [0,1]
  if (tAB < 0 || tAB > 1 || tCD < 0 || tCD > 1) return null;

  return {
    x:   ax + tAB * dxAB,
    y:   ay + tAB * dyAB,
    tAB,
    tCD,
  };
};

/**
 * Versión que acepta objetos wall directamente.
 * wall = { x1, y1, x2, y2 }
 */
export const segmentIntersectWall = (ax, ay, bx, by, wall) =>
  segmentIntersect(ax, ay, bx, by, wall.x1, wall.y1, wall.x2, wall.y2);

// ─── Distancia punto a segmento ───────────────────────────────
/**
 * Distancia mínima de un punto (px, py) a un segmento (ax,ay)→(bx,by).
 * Retorna { dist, t, cx, cy } donde t es el parámetro del punto más cercano
 * y (cx,cy) son sus coordenadas.
 */
export const pointToSegment = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  if (lenSq < 1e-10) {
    const dist = Math.hypot(px - ax, py - ay);
    return { dist, t: 0, cx: ax, cy: ay };
  }

  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return { dist: Math.hypot(px - cx, py - cy), t, cx, cy };
};

// ─── Punto sobre segmento paramétrico ────────────────────────
/**
 * Calcula las coordenadas absolutas de un punto t sobre un segmento.
 * t=0 → (x1,y1), t=1 → (x2,y2)
 */
export const pointOnSegment = (x1, y1, x2, y2, t) => ({
  x: x1 + t * (x2 - x1),
  y: y1 + t * (y2 - y1),
});

/**
 * Calcula las coordenadas absolutas del inicio y fin de una apertura
 * a partir de la pared padre y los parámetros t1/t2.
 */
export const openingToSegment = (wall, opening) => {
  const p1 = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, opening.t1);
  const p2 = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, opening.t2);
  return { x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y };
};

// ─── Longitud de segmento ─────────────────────────────────────
export const segmentLength = (x1, y1, x2, y2) =>
  Math.hypot(x2 - x1, y2 - y1);

// ─── Normalización de vector ──────────────────────────────────
export const normalize = (dx, dy) => {
  const len = Math.hypot(dx, dy);
  if (len < 1e-10) return { nx: 0, ny: 0 };
  return { nx: dx / len, ny: dy / len };
};

// ─── AABB (bounding box) ──────────────────────────────────────
/**
 * Calcula el bounding box de un segmento con padding opcional.
 */
export const segmentBounds = (x1, y1, x2, y2, pad = 0) => ({
  minX: Math.min(x1, x2) - pad,
  minY: Math.min(y1, y2) - pad,
  maxX: Math.max(x1, x2) + pad,
  maxY: Math.max(y1, y2) + pad,
});

/**
 * Devuelve true si un punto está dentro de un bounding box.
 */
export const pointInBounds = (px, py, bounds) =>
  px >= bounds.minX && px <= bounds.maxX &&
  py >= bounds.minY && py <= bounds.maxY;

/**
 * Devuelve true si el bounding box de un segmento AB se solapa
 * con el bounding box de un segmento CD (con tolerancia eps).
 * Pre-filtro rápido antes de correr segmentIntersect.
 */
export const boundsOverlap = (ax, ay, bx, by, cx, cy, dx, dy, eps = 1e-6) => {
  if (Math.max(ax, bx) + eps < Math.min(cx, dx)) return false;
  if (Math.min(ax, bx) - eps > Math.max(cx, dx)) return false;
  if (Math.max(ay, by) + eps < Math.min(cy, dy)) return false;
  if (Math.min(ay, by) - eps > Math.max(cy, dy)) return false;
  return true;
};

// ─── Cálculo de segmentos activos de una pared ───────────────
/**
 * Dado un wall y sus openings, devuelve los sub-segmentos de la pared
 * que siguen siendo sólidos (excluyendo las aperturas abiertas).
 *
 * Usado por CollisionEngine y FOVEngine para saber qué geometría
 * realmente bloquea.
 *
 * @param {object}   wall      - { id, x1, y1, x2, y2, blocksVision, blocksMovement }
 * @param {object[]} openings  - aperturas del mapa (se filtran por wallId)
 * @param {'vision'|'movement'} mode
 * @returns {{ x1,y1,x2,y2 }[]}  sub-segmentos sólidos
 */
export const getActiveWallSegments = (wall, openings, mode = 'movement') => {
  // Aperturas sobre esta pared, ordenadas por t1
  const wallOpenings = openings
    .filter(o => o.wallId === wall.id)
    .sort((a, b) => a.t1 - b.t1);

  if (wallOpenings.length === 0) {
    // Sin aperturas: la pared entera es sólida
    const blocks = mode === 'vision' ? wall.blocksVision : wall.blocksMovement;
    return blocks ? [{ x1: wall.x1, y1: wall.y1, x2: wall.x2, y2: wall.y2 }] : [];
  }

  const segments = [];
  let cursor = 0; // parámetro t actual

  for (const opening of wallOpenings) {
    // Determinar si esta apertura bloquea en el modo dado
    const blocksThis = openingBlocks(opening, mode);

    // Segmento de pared antes de la apertura
    if (opening.t1 > cursor) {
      const p1 = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, cursor);
      const p2 = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, opening.t1);
      if (wall.blocksVision || mode === 'movement' && wall.blocksMovement) {
        segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
      }
    }

    // Si la apertura en sí bloquea, agregarla como segmento
    if (blocksThis) {
      const p1 = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, opening.t1);
      const p2 = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, opening.t2);
      segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y });
    }

    cursor = opening.t2;
  }

  // Segmento final después de la última apertura
  if (cursor < 1) {
    const p1 = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, cursor);
    const blocks = mode === 'vision' ? wall.blocksVision : wall.blocksMovement;
    if (blocks) {
      segments.push({ x1: p1.x, y1: p1.y, x2: wall.x2, y2: wall.y2 });
    }
  }

  return segments;
};

/**
 * Determina si una apertura bloquea en un modo dado,
 * respetando el estado open/locked y el override manual.
 */
export const openingBlocks = (opening, mode = 'movement') => {
  // Override manual tiene prioridad
  if (mode === 'vision'    && opening.blocksVision    !== null) return opening.blocksVision;
  if (mode === 'movement'  && opening.blocksMovement  !== null) return opening.blocksMovement;

  // Comportamiento por defecto según tipo y estado
  if (opening.type === 'window') {
    return mode === 'movement'; // ventana: bloquea movimiento, no visión
  }
  if (opening.type === 'door') {
    return !opening.open; // puerta cerrada bloquea todo; abierta nada
  }
  return true;
};

/**
 * Construye la lista completa de segmentos geométricos activos
 * del mapa para un modo dado. Resultado cacheable por frame.
 *
 * @param {object[]} walls
 * @param {object[]} openings
 * @param {'vision'|'movement'} mode
 * @returns {{ x1,y1,x2,y2 }[]}
 */
export const buildActiveSegments = (walls, openings, mode = 'movement') => {
  const result = [];
  for (const wall of walls) {
    const segs = getActiveWallSegments(wall, openings, mode);
    for (const s of segs) result.push(s);
  }
  return result;
};
