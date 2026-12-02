// ── src/canvas/movement.engine.js ─────────────────────────────
/**
 * MovementEngine
 *
 * Motor centralizado de movimiento. Todo input (teclado, mouse drag,
 * pathfinding, IA) pasa por aquí antes de actualizar la posición.
 *
 * Flujo:
 *   Input → MovementRequest → MovementEngine → CollisionEngine → PositionResult
 *
 * Las posiciones se trabajan en píxeles-mundo (pre-cámara).
 * El snap a celda ocurre DESPUÉS de la validación, no antes.
 */

import { resolveMovement } from './collision.engine';
// region store se importa lazy en postMoveRegionCheck para evitar deps circulares

// ─── Tipos de request ─────────────────────────────────────────
// MovementRequest = {
//   tokenId:   string,
//   fromX:     number,   // posición actual (px mundo, centro del token)
//   fromY:     number,
//   toX:       number,   // posición objetivo (px mundo)
//   toY:       number,
//   walls:     object[],
//   openings:  object[],
//   snapToGrid: boolean,
//   cellW:     number,   // solo si snapToGrid=true
//   cellH:     number,
//   offsetX:   number,   // offset de la grilla en el mundo
//   offsetY:   number,
// }

// ─── Resolución principal ─────────────────────────────────────
/**
 * Procesa un MovementRequest y retorna la posición válida final.
 *
 * @returns {{
 *   x:        number,   posición final (centro del token)
 *   y:        number,
 *   col:      number,   celda destino (si snap)
 *   row:      number,
 *   blocked:  boolean,
 *   wallId:   string|null
 * }}
 */
export const resolveRequest = (request) => {
  const {
    fromX, fromY, toX, toY,
    walls = [], openings = [],
    snapToGrid = true,
    cellW = 64, cellH = 64,
    offsetX = 0, offsetY = 0,
  } = request;

  // 1. Resolver colisiones en espacio continuo
  const result = resolveMovement(fromX, fromY, toX, toY, walls, openings);

  // 2. Snap a celda si corresponde
  if (snapToGrid && cellW > 0 && cellH > 0) {
    const col = Math.floor((result.x - offsetX) / cellW);
    const row = Math.floor((result.y - offsetY) / cellH);
    const snappedX = offsetX + col * cellW + cellW / 2;
    const snappedY = offsetY + row * cellH + cellH / 2;

    // Verificar que el snap no cruzó una pared adicional
    const snapResult = resolveMovement(result.x, result.y, snappedX, snappedY, walls, openings);

    return {
      x:       snapResult.x,
      y:       snapResult.y,
      col:     Math.floor((snapResult.x - offsetX) / cellW),
      row:     Math.floor((snapResult.y - offsetY) / cellH),
      blocked: result.blocked || snapResult.blocked,
      wallId:  result.wallId ?? snapResult.wallId,
    };
  }

  // Sin snap: retornar posición libre
  const col = Math.floor((result.x - offsetX) / cellW);
  const row = Math.floor((result.y - offsetY) / cellH);

  return {
    x:       result.x,
    y:       result.y,
    col,
    row,
    blocked: result.blocked,
    wallId:  result.wallId,
  };
};

// ─── Movimiento por teclado ───────────────────────────────────
/**
 * Convierte una tecla de dirección a un MovementRequest.
 *
 * @param {string}  key       - 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight'
 * @param {object}  token     - { _id, col, row }
 * @param {object}  layout    - { cellW, cellH, offsetX, offsetY }
 * @param {object[]} walls
 * @param {object[]} openings
 * @returns {object|null}     - MovementRequest o null si tecla irrelevante
 */
export const keyToRequest = (key, token, layout, walls, openings) => {
  const { cellW, cellH, offsetX, offsetY } = layout;

  const DIRECTIONS = {
    ArrowUp:    { dc: 0,  dr: -1 },
    ArrowDown:  { dc: 0,  dr:  1 },
    ArrowLeft:  { dc: -1, dr:  0 },
    ArrowRight: { dc: 1,  dr:  0 },
    w: { dc: 0,  dr: -1 },
    s: { dc: 0,  dr:  1 },
    a: { dc: -1, dr:  0 },
    d: { dc: 1,  dr:  0 },
  };

  const dir = DIRECTIONS[key];
  if (!dir) return null;

  // Centro actual del token en píxeles-mundo
  const fromX = offsetX + (token.col + 0.5) * cellW;
  const fromY = offsetY + (token.row + 0.5) * cellH;

  // Centro objetivo
  const toX = fromX + dir.dc * cellW;
  const toY = fromY + dir.dr * cellH;

  return {
    tokenId:    token._id,
    fromX, fromY,
    toX, toY,
    walls,
    openings,
    snapToGrid: true,
    cellW, cellH, offsetX, offsetY,
  };
};

// ─── Movimiento por drag (mouse) ──────────────────────────────
/**
 * Convierte una posición de mouse a un MovementRequest.
 * El token se frena en el último punto válido antes de la pared.
 *
 * @param {number}  mouseX, mouseY  - posición del mouse en px mundo
 * @param {object}  token           - { _id, col, row }
 * @param {object}  layout          - { cellW, cellH, offsetX, offsetY }
 * @param {object[]} walls
 * @param {object[]} openings
 * @returns {object}  MovementRequest
 */
export const dragToRequest = (mouseX, mouseY, token, layout, walls, openings) => {
  const { cellW, cellH, offsetX, offsetY } = layout;

  // Centro actual del token en píxeles-mundo
  const fromX = offsetX + (token.col + 0.5) * cellW;
  const fromY = offsetY + (token.row + 0.5) * cellH;

  return {
    tokenId:    token._id,
    fromX, fromY,
    toX: mouseX,
    toY: mouseY,
    walls,
    openings,
    snapToGrid: true,
    cellW, cellH, offsetX, offsetY,
  };
};


// ─── Post-move: verificar cruce de regiones ───────────────────
/**
 * Llamar después de que el token se movió y la nueva posición fue
 * confirmada. Dispara los triggers de enter/exit si corresponde.
 *
 * @param {string}   tokenId
 * @param {{ x,y }}  prevPos   posición anterior en px-mundo
 * @param {{ x,y }}  nextPos   posición nueva en px-mundo
 * @param {string}   campaignId
 */
export const postMoveRegionCheck = (tokenId, prevPos, nextPos, campaignId) => {
  // Import lazy para evitar dependencia circular
  import('@/store/region.store').then(({ useRegionStore }) => {
    useRegionStore.getState().checkCrossings(tokenId, prevPos, nextPos, campaignId);
  }).catch(() => {});
};
