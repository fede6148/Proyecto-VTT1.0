// ── src/canvas/collision.engine.js ────────────────────────────
/**
 * CollisionEngine
 *
 * Recibe un movimiento (posición actual → posición objetivo) y
 * devuelve la posición válida real, frenando el token exactamente
 * en el primer punto de colisión con la geometría del mapa.
 *
 * Trabaja en coordenadas píxeles-mundo (pre-cámara).
 * Sin estado — todas las funciones son puras dado el mapa.
 */

import {
  segmentIntersect,
  buildActiveSegments,
  boundsOverlap,
} from './geometry.engine';

// Distancia mínima que el token mantiene de la pared al frenar.
// Evita que quede exactamente sobre el segmento y cause jitter.
const WALL_EPSILON = 0.5;

// ─── Consulta principal ───────────────────────────────────────
/**
 * Resuelve el movimiento de un token desde (x0,y0) hasta (x1,y1).
 *
 * @param {number}   x0, y0    - posición actual
 * @param {number}   x1, y1    - posición objetivo
 * @param {object[]} walls     - walls del mapa activo
 * @param {object[]} openings  - openings del mapa activo
 * @returns {{ x, y, blocked, wallId }}
 *   x, y      = posición válida final
 *   blocked   = true si se frenó contra una pared
 *   wallId    = id de la pared que bloqueó (si aplica)
 */
export const resolveMovement = (x0, y0, x1, y1, walls, openings) => {
  if (x0 === x1 && y0 === y1) return { x: x0, y: y0, blocked: false, wallId: null };

  // Construir segmentos activos de movimiento (puertas abiertas ya excluidas)
  const segments = buildActiveSegments(walls, openings, 'movement');

  let closestT   = 1;      // parámetro más cercano sobre el segmento de movimiento
  let hitWallId  = null;

  const dx = x1 - x0;
  const dy = y1 - y0;

  for (const seg of segments) {
    // Pre-filtro por bounding box
    if (!boundsOverlap(x0, y0, x1, y1, seg.x1, seg.y1, seg.x2, seg.y2, 2)) continue;

    const hit = segmentIntersect(x0, y0, x1, y1, seg.x1, seg.y1, seg.x2, seg.y2);
    if (!hit) continue;

    if (hit.tAB < closestT) {
      closestT  = hit.tAB;
      hitWallId = seg._wallId ?? null;
    }
  }

  if (closestT >= 1) {
    // Sin colisión — movimiento libre
    return { x: x1, y: y1, blocked: false, wallId: null };
  }

  // Retroceder ligeramente del punto de impacto
  const safeT = Math.max(0, closestT - WALL_EPSILON / Math.hypot(dx, dy));

  return {
    x:       x0 + safeT * dx,
    y:       y0 + safeT * dy,
    blocked: true,
    wallId:  hitWallId,
  };
};

// ─── Consulta de visión ───────────────────────────────────────
/**
 * Devuelve true si hay línea de visión libre entre dos puntos,
 * respetando la geometría de visión (no de movimiento).
 *
 * @param {number}   x0, y0
 * @param {number}   x1, y1
 * @param {object[]} walls
 * @param {object[]} openings
 */
export const hasLineOfSight = (x0, y0, x1, y1, walls, openings) => {
  const segments = buildActiveSegments(walls, openings, 'vision');

  for (const seg of segments) {
    if (!boundsOverlap(x0, y0, x1, y1, seg.x1, seg.y1, seg.x2, seg.y2, 1)) continue;
    const hit = segmentIntersect(x0, y0, x1, y1, seg.x1, seg.y1, seg.x2, seg.y2);
    if (hit) return false;
  }

  return true;
};

// ─── Hit-test sobre apertura ──────────────────────────────────
/**
 * Dado un punto (px, py) en coordenadas mundo, devuelve la apertura
 * más cercana dentro del radio dado, o null.
 *
 * Usado por GameCanvas para detectar clicks en puertas/ventanas.
 *
 * @param {number}   px, py
 * @param {object[]} walls
 * @param {object[]} openings
 * @param {number}   radius   - distancia máxima en px
 * @returns {object|null}     - opening completo o null
 */
export const findOpeningAt = (px, py, walls, openings, radius = 12) => {
  let closest   = null;
  let minDist   = Infinity;

  for (const opening of openings) {
    const wall = walls.find(w => w.id === opening.wallId);
    if (!wall) continue;

    // Punto medio de la apertura
    const mx = wall.x1 + (opening.t1 + opening.t2) / 2 * (wall.x2 - wall.x1);
    const my = wall.y1 + (opening.t1 + opening.t2) / 2 * (wall.y2 - wall.y1);

    const d = Math.hypot(px - mx, py - my);
    if (d < radius && d < minDist) {
      minDist = d;
      closest = opening;
    }
  }

  return closest;
};

// ─── Hit-test sobre pared ─────────────────────────────────────
/**
 * Devuelve la pared más cercana a un punto dentro del radio dado.
 * Usado por el editor para seleccionar/eliminar paredes.
 *
 * @param {number}   px, py
 * @param {object[]} walls
 * @param {number}   radius
 * @returns {object|null}
 */
export const findWallAt = (px, py, walls, radius = 10) => {
  let closest = null;
  let minDist = Infinity;

  for (const wall of walls) {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const lenSq = dx * dx + dy * dy;
    let t = 0;
    if (lenSq > 1e-10) {
      t = Math.max(0, Math.min(1,
        ((px - wall.x1) * dx + (py - wall.y1) * dy) / lenSq
      ));
    }
    const cx = wall.x1 + t * dx;
    const cy = wall.y1 + t * dy;
    const d  = Math.hypot(px - cx, py - cy);

    if (d < radius && d < minDist) {
      minDist = d;
      closest = wall;
    }
  }

  return closest;
};
