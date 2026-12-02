// ── src/canvas/region.engine.js ───────────────────────────────
/**
 * RegionEngine — detección geométrica de regiones.
 *
 * Funciones puras: no tienen estado, no importan stores.
 * Son llamadas por movement.engine.js y el render loop.
 */

// ─── Point in Rect ────────────────────────────────────────────
/**
 * @param {{ x,y }} point  coords mundo
 * @param {{ x,y,w,h }} rect
 */
export const pointInRect = (point, rect) =>
  point.x >= rect.x &&
  point.x <= rect.x + rect.w &&
  point.y >= rect.y &&
  point.y <= rect.y + rect.h;

// ─── Point in Polygon (ray casting) ──────────────────────────
/**
 * @param {{ x,y }} point
 * @param {{ x,y }[]} polygon
 */
export const pointInPolygon = (point, polygon) => {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  const { x, y } = point;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x, yi = polygon[i].y;
    const xj = polygon[j].x, yj = polygon[j].y;
    const intersect = ((yi > y) !== (yj > y)) &&
                      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

// ─── API principal ────────────────────────────────────────────

/**
 * Determina si un punto está dentro de una región.
 * @param {{ x,y }} point
 * @param {object} region  RegionSchema
 */
export const pointInRegion = (point, region) => {
  if (!region.active) return false;
  if (region.shape === 'rect')    return pointInRect(point, region.rect);
  if (region.shape === 'polygon') return pointInPolygon(point, region.polygon);
  return false;
};

/**
 * Dados los conjuntos "anterior" y "nuevo" de regiones que contienen
 * un token, retorna los eventos de cruce.
 *
 * @param {Set<string>} prevIds   regionIds antes del movimiento
 * @param {Set<string>} nextIds   regionIds después del movimiento
 * @returns {{ entered: string[], exited: string[] }}
 */
export const computeCrossings = (prevIds, nextIds) => {
  const entered = [...nextIds].filter(id => !prevIds.has(id));
  const exited  = [...prevIds].filter(id => !nextIds.has(id));
  return { entered, exited };
};

/**
 * Retorna el conjunto de ids de regiones que contienen el punto.
 * @param {{ x,y }} point
 * @param {object[]} regions
 * @returns {Set<string>}
 */
export const getRegionsAt = (point, regions) => {
  const result = new Set();
  for (const r of regions) {
    if (pointInRegion(point, r)) result.add(r._id?.toString() ?? r.id);
  }
  return result;
};

// ─── Dibujado de regiones en canvas ──────────────────────────

/**
 * Dibuja todas las regiones visibles en el canvas.
 * Solo el GM ve todas; los jugadores solo ven las no-gmOnly.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object[]} regions
 * @param {boolean}  isGM
 * @param {string|null} selectedRegionId
 * @param {string}   activeTool  para mostrar handles de edición
 */
export const drawRegions = (ctx, regions, isGM, selectedRegionId = null, activeTool = '') => {
  if (!regions?.length) return;

  const isEditing = activeTool?.startsWith('region');

  ctx.save();

  for (const region of regions) {
    if (!region.active) continue;
    if (region.gmOnly && !isGM) continue;

    const isSelected = region._id?.toString() === selectedRegionId ||
                       region.id === selectedRegionId;

    const color     = region.color   ?? '#7c3aed';
    const opacity   = region.opacity ?? 0.25;
    const alpha     = isSelected ? Math.min(1, opacity + 0.15) : opacity;
    const lineAlpha = isSelected ? 0.9 : 0.55;

    // ── Rellenar ──
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle   = color;
    _drawShape(ctx, region);
    ctx.fill();
    ctx.restore();

    // ── Borde ──
    ctx.save();
    ctx.globalAlpha   = lineAlpha;
    ctx.strokeStyle   = color;
    ctx.lineWidth     = isSelected ? 2 : 1;
    ctx.setLineDash(isSelected ? [] : [6, 3]);
    _drawShape(ctx, region);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // ── Nombre (solo GM o región no gmOnly) ──
    if (isGM || !region.gmOnly) {
      const center = getRegionCenter(region);
      ctx.save();
      ctx.font         = '12px sans-serif';
      ctx.textAlign    = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle    = color;
      ctx.globalAlpha  = isSelected ? 0.95 : 0.7;
      // Fondo para legibilidad
      const w = ctx.measureText(region.name).width + 12;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(center.x - w / 2, center.y - 10, w, 20);
      ctx.fillStyle   = '#ffffff';
      ctx.globalAlpha = isSelected ? 0.95 : 0.75;
      ctx.fillText(region.name, center.x, center.y);
      ctx.restore();
    }

    // ── Handles de vértices (solo en modo edición) ──
    if (isEditing && isGM && isSelected && region.shape === 'polygon') {
      drawPolygonHandles(ctx, region.polygon, color);
    }
    if (isEditing && isGM && isSelected && region.shape === 'rect') {
      drawRectHandles(ctx, region.rect, color);
    }
  }

  ctx.restore();
};

// ─── Helpers de dibujo ───────────────────────────────────────

const _drawShape = (ctx, region) => {
  if (region.shape === 'rect') {
    const { x, y, w, h } = region.rect;
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.closePath();
  } else if (region.shape === 'polygon') {
    const pts = region.polygon;
    if (!pts?.length) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  }
};

const drawPolygonHandles = (ctx, polygon, color) => {
  ctx.save();
  for (const pt of polygon) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
    ctx.fillStyle   = color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
};

const drawRectHandles = (ctx, rect, color) => {
  const corners = [
    { x: rect.x,          y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x,          y: rect.y + rect.h },
  ];
  ctx.save();
  for (const pt of corners) {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 6, 0, Math.PI * 2);
    ctx.fillStyle   = color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth   = 1.5;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
};

// ─── Centro geométrico de una región ─────────────────────────
export const getRegionCenter = (region) => {
  if (region.shape === 'rect') {
    return {
      x: region.rect.x + region.rect.w / 2,
      y: region.rect.y + region.rect.h / 2,
    };
  }
  // Centroide del polígono
  const pts = region.polygon ?? [];
  if (!pts.length) return { x: 0, y: 0 };
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  return { x: cx, y: cy };
};

// ─── Hit test de región ───────────────────────────────────────
/**
 * Retorna la primera región que contiene el punto (para selección con click).
 * Prioriza regiones seleccionadas y las de menor área.
 */
export const findRegionAt = (point, regions) => {
  const candidates = regions.filter(r => r.active && pointInRegion(point, r));
  if (!candidates.length) return null;

  // Ordenar por área (menor primero — pick la más pequeña)
  candidates.sort((a, b) => regionArea(a) - regionArea(b));
  return candidates[0];
};

const regionArea = (region) => {
  if (region.shape === 'rect') return region.rect.w * region.rect.h;
  // Área del polígono (Shoelace formula)
  const pts = region.polygon ?? [];
  let area = 0;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    area += (pts[j].x + pts[i].x) * (pts[j].y - pts[i].y);
  }
  return Math.abs(area / 2);
};
