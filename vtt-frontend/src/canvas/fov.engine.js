// ── src/canvas/fov.engine.js ───────────────────────────────────
/**
 * FOVEngine — Field of Vision por raycasting geométrico.
 *
 * A diferencia del fog.service.js del backend (que trabaja sobre
 * celdas de la grilla), este motor trabaja con segmentos geométricos
 * (walls/openings) y produce una región de visibilidad como polígono.
 *
 * Usado por el renderer para dibujar la niebla dinámica sobre el canvas.
 *
 * Algoritmo:
 *   1. Recolectar todos los endpoints de los segmentos activos de visión.
 *   2. Por cada ángulo único (endpoint ± epsilon), lanzar un rayo.
 *   3. El rayo más corto que intersecta geometría define el borde visible.
 *   4. Construir un polígono con todos esos puntos (ordenados por ángulo).
 *   5. Dibujar el polígono como región visible (clip de niebla).
 */

import {
  segmentIntersect,
  buildActiveSegments,
  boundsOverlap,
} from './geometry.engine';

const TWO_PI = Math.PI * 2;
const EPSILON = 1e-6;
const RAY_PADDING = 1e-4; // pequeño offset angular para evitar gaps

// ─── API principal ────────────────────────────────────────────
/**
 * Calcula el polígono de visión desde un punto origen.
 *
 * @param {number}   originX, originY  - centro del token en px mundo
 * @param {number}   radius            - radio de visión en px mundo
 * @param {object[]} walls
 * @param {object[]} openings
 * @param {object}   mapBounds         - { x, y, w, h } límites del mapa
 * @returns {{ points: {x,y}[], polygon: string }}
 *   points  = array de {x,y} ordenado
 *   polygon = string listo para ctx.Path2D o atributo SVG 'points'
 */
export const computeFOVPolygon = (originX, originY, radius, walls, openings, mapBounds) => {
  // Segmentos activos de visión
  const segments = buildActiveSegments(walls, openings, 'vision');

  // Agregar las 4 paredes del mapa como límite del campo visual
  const { x: bx, y: by, w: bw, h: bh } = mapBounds;
  const boundarySegs = [
    { x1: bx,      y1: by,      x2: bx + bw, y2: by      },
    { x1: bx + bw, y1: by,      x2: bx + bw, y2: by + bh },
    { x1: bx + bw, y1: by + bh, x2: bx,      y2: by + bh },
    { x1: bx,      y1: by + bh, x2: bx,      y2: by      },
  ];
  const allSegments = [...segments, ...boundarySegs];

  // Recolectar ángulos únicos hacia todos los endpoints
  const angles = collectAngles(originX, originY, allSegments);

  // Por cada ángulo lanzar rayo y obtener punto de impacto
  const hitPoints = [];
  for (const angle of angles) {
    for (const offset of [-RAY_PADDING, 0, RAY_PADDING]) {
      const pt = castRay(originX, originY, angle + offset, radius, allSegments);
      hitPoints.push(pt);
    }
  }

  // Ordenar por ángulo
  hitPoints.sort((a, b) => a.angle - b.angle);

  // Eliminar duplicados muy cercanos
  const deduped = dedupe(hitPoints, 0.5);

  return {
    points:  deduped,
    polygon: deduped.map(p => `${p.x},${p.y}`).join(' '),
  };
};

// ─── Cálculo de polígono de visión para múltiples tokens ──────
/**
 * Unión de polígonos de visión de varios tokens.
 * Retorna un array de polígonos (uno por token) para dibujar
 * con compositing operation 'destination-out' sobre la capa de niebla.
 */
export const computeMultiFOV = (tokens, walls, openings, mapBounds, layout) => {
  const { cellW, cellH, offsetX, offsetY } = layout;

  return tokens
    .filter(t => t.col != null && t.row != null)
    .map(token => {
      const cx = offsetX + (token.col + 0.5) * cellW;
      const cy = offsetY + (token.row + 0.5) * cellH;
      const radiusPx = (token.visionRadius ?? 6) * Math.min(cellW, cellH);

      return {
        tokenId: token._id,
        ...computeFOVPolygon(cx, cy, radiusPx, walls, openings, mapBounds),
      };
    });
};

// ─── Helpers internos ─────────────────────────────────────────

/**
 * Recolecta los ángulos hacia todos los endpoints de los segmentos.
 */
const collectAngles = (ox, oy, segments) => {
  const angles = new Set();

  for (const seg of segments) {
    const a1 = Math.atan2(seg.y1 - oy, seg.x1 - ox);
    const a2 = Math.atan2(seg.y2 - oy, seg.x2 - ox);
    angles.add(normalizeAngle(a1));
    angles.add(normalizeAngle(a2));
  }

  // Incluir los 4 puntos cardinales para cubrir áreas sin geometría
  for (let i = 0; i < 4; i++) {
    angles.add(normalizeAngle(i * Math.PI / 2));
  }

  return Array.from(angles);
};

/**
 * Lanza un rayo desde (ox, oy) en la dirección dada y retorna
 * el punto de impacto más cercano dentro del radio.
 */
const castRay = (ox, oy, angle, radius, segments) => {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);

  // Destino del rayo (al borde del radio)
  const rx = ox + dx * radius;
  const ry = oy + dy * radius;

  let minT  = 1; // parámetro sobre el rayo (0=origen, 1=destino)
  let hitX  = rx;
  let hitY  = ry;

  for (const seg of segments) {
    // Pre-filtro por bounding box
    if (!boundsOverlap(ox, oy, rx, ry, seg.x1, seg.y1, seg.x2, seg.y2, 2)) continue;

    const hit = segmentIntersect(ox, oy, rx, ry, seg.x1, seg.y1, seg.x2, seg.y2);
    if (!hit) continue;

    if (hit.tAB < minT - EPSILON) {
      minT = hit.tAB;
      hitX = hit.x;
      hitY = hit.y;
    }
  }

  return { x: hitX, y: hitY, angle };
};

const normalizeAngle = (a) => {
  while (a < 0)      a += TWO_PI;
  while (a > TWO_PI) a -= TWO_PI;
  return a;
};

const dedupe = (points, minDist) => {
  if (points.length === 0) return [];
  const result = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const prev = result[result.length - 1];
    const d = Math.hypot(points[i].x - prev.x, points[i].y - prev.y);
    if (d > minDist) result.push(points[i]);
  }
  return result;
};

// ─── Dibujo del polígono de niebla en canvas ─────────────────
/**
 * Dibuja la capa de niebla con FOV dinámico en el canvas.
 *
 * Estrategia:
 *   1. Dibujar rectángulo opaco sobre todo el mapa (niebla completa).
 *   2. Para cada token de jugador, recortar el polígono de visión
 *      usando 'destination-out' (hace el área visible transparente).
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object[]} tokens      - tokens de jugadores con visionRadius
 * @param {object[]} walls
 * @param {object[]} openings
 * @param {object}   mapBounds   - { x, y, w, h }
 * @param {object}   layout      - { cellW, cellH, offsetX, offsetY }
 * @param {boolean}  isGM        - el GM ve todo con overlay tenue
 */
export const drawFOVFog = (
  ctx,
  tokens,
  walls,
  openings,
  mapBounds,
  layout,
  isGM,
  fogGrid = [],
  fogCols = 0,
  fogRows = 0
) => {
  const { x: bx, y: by, w: bw, h: bh } = mapBounds;

  ctx.save();

  if (isGM) {
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
    return;
  }

  if (!fogGrid?.length || !fogCols || !fogRows) {
    ctx.fillStyle = 'rgba(0,0,0,0.92)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.restore();
    return;
  }

  const { cellW, cellH, offsetX, offsetY } = layout;

  for (let row = 0; row < fogRows; row++) {
    for (let col = 0; col < fogCols; col++) {
      const i = row * fogCols + col;
      const val = fogGrid[i];

      const px = offsetX + col * cellW;
      const py = offsetY + row * cellH;

      if (px + cellW < bx || py + cellH < by || px > bx + bw || py > by + bh) continue;

      if (val === 0) {
        // Nunca visto
        ctx.fillStyle = 'rgba(0,0,0,0.92)';
        ctx.fillRect(px, py, cellW, cellH);
      } else if (val === 1) {
        // Explorado, no visible ahora
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(px, py, cellW, cellH);
      } else if (val === 2) {
        // Visible ahora: no dibujar fog
      }
    }
  }

  ctx.restore();
};