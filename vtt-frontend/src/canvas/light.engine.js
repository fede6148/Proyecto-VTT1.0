// ── src/canvas/light.engine.js ─────────────────────────────────
/**
 * LightEngine v2 — renderizado de luces con sombras dinámicas.
 *
 * ARQUITECTURA
 * ─────────────────────────────────────────────────────────────
 * 1. OffscreenCanvas del tamaño del mapa (coords mundo).
 * 2. Rellenarlo con el color/alpha de oscuridad base.
 * 3. Por cada luz, recortar su área con destination-out:
 *    a. Calcular polígono FOV via raycasting (si hay walls).
 *    b. Aplicar gradiente radial con falloff dentro del polígono.
 *    c. Agregar franja de penumbra en los bordes del polígono (sombra suave).
 * 4. Componer el resultado sobre el ctx principal.
 *
 * CACHÉ DE FOV
 * ─────────────────────────────────────────────────────────────
 * El raycasting es caro. Se cachea el polígono por (lightId, wallsHash)
 * y se invalida solo cuando cambian las paredes o la posición de la luz.
 * Para luces con animación de posición (move), se recalcula cada N frames.
 *
 * TIPOS DE LUZ
 * ─────────────────────────────────────────────────────────────
 *   point   — gradiente radial + FOV polygon
 *   cone    — gradiente radial dentro de sector angular + FOV polygon
 *   ambient — rect completo, intensity reducida
 */

import { computeFOVPolygon } from './fov.engine';

// ─── Falloff presets ──────────────────────────────────────────
const FALLOFF = {
  linear:    (t) => 1 - t,
  quadratic: (t) => 1 - t * t,
  smooth:    (t) => 1 - (3 * t * t - 2 * t * t * t),
  flat:      ()  => 1,
};

// ─── Cache de polígonos FOV ───────────────────────────────────
// Map<lightId, { polygon, wallsHash, lx, ly, radius }>
const _fovCache = new Map();
let   _wallsHashCache = '';

/**
 * Hash rápido de la configuración de paredes.
 * Invalida el cache cuando se agregan/eliminan/mueven paredes.
 */
const hashWalls = (walls) => {
  if (!walls.length) return '';
  // Usar longitud + primeros/últimos ids como fingerprint rápido
  return `${walls.length}_${walls[0]?.id ?? ''}_${walls[walls.length - 1]?.id ?? ''}`;
};

const getCachedFOV = (light, walls, openings, mapBounds) => {
  const wallsHash = hashWalls(walls);

  // Invalidar todo el cache si las paredes cambiaron
  if (wallsHash !== _wallsHashCache) {
    _fovCache.clear();
    _wallsHashCache = wallsHash;
  }

  const cached = _fovCache.get(light.id);
  if (
    cached &&
    cached.lx     === light.x &&
    cached.ly     === light.y &&
    cached.radius === light.radius
  ) {
    return cached.polygon;
  }

  // Recalcular
  const fov = computeFOVPolygon(light.x, light.y, light.radius ?? 60, walls, openings, mapBounds);
  const polygon = fov.points.length >= 3 ? fov.points : null;

  _fovCache.set(light.id, {
    polygon,
    wallsHash,
    lx:     light.x,
    ly:     light.y,
    radius: light.radius,
  });

  return polygon;
};

/** Forzar invalidación del cache (llamar al mover una pared). */
export const invalidateLightCache = () => {
  _fovCache.clear();
  _wallsHashCache = '';
  _shadowCache.clear();
};

// ─── Cache de sombras pre-renderizadas ───────────────────────
// Para luces sin animación de posición, la capa de sombra (polígono FOV
// + gradiente) es estática. Se cachea como ImageBitmap y se reutiliza
// hasta que la luz o las paredes cambien.
// Map<lightId, { bitmap: ImageBitmap, lx, ly, radius, falloff, wallsHash }>
const _shadowCache = new Map();

// eslint-disable-next-line no-unused-vars
const getShadowBitmap = async (offCtx, lx, ly, light, polygon, falloff, offW, offH) => {
  // Solo cachear luces sin animación de posición
  if (light.animation?.type !== 'none') return null;

  const wallsHash = _wallsHashCache;
  const cached    = _shadowCache.get(light.id);

  if (
    cached &&
    cached.lx       === lx &&
    cached.ly       === ly &&
    cached.radius   === light.radius &&
    cached.falloff  === (light.falloff ?? 'quadratic') &&
    cached.wallsHash === wallsHash
  ) {
    return cached.bitmap;
  }

  // Crear el bitmap de sombra para esta luz
  const tmpCanvas = new OffscreenCanvas(offW, offH);
  const tmpCtx    = tmpCanvas.getContext('2d');

  // Base transparente
  tmpCtx.clearRect(0, 0, offW, offH);

  // Dibujar la zona iluminada (destination-over + gradiente)
  const r = light.radius ?? 60;
  const falloffFn = FALLOFF[light.falloff ?? 'quadratic'] ?? FALLOFF.quadratic;

  tmpCtx.save();
  if (polygon) {
    tmpCtx.beginPath();
    tmpCtx.moveTo(polygon[0].x, polygon[0].y);
    for (let i = 1; i < polygon.length; i++) tmpCtx.lineTo(polygon[i].x, polygon[i].y);
    tmpCtx.closePath();
    tmpCtx.clip();
  }

  const grad = tmpCtx.createRadialGradient(lx, ly, 0, lx, ly, r);
  addFalloffStops(grad, falloffFn, 1.0); // intensidad 1.0, se modula al dibujar
  tmpCtx.fillStyle = grad;
  tmpCtx.beginPath();
  tmpCtx.arc(lx, ly, r, 0, Math.PI * 2);
  tmpCtx.fill();

  if (polygon) drawPenumbra(tmpCtx, lx, ly, r, 1.0, polygon);
  tmpCtx.restore();

  const bitmap = await tmpCanvas.transferToImageBitmap();
  _shadowCache.set(light.id, { bitmap, lx, ly, radius: light.radius, falloff: light.falloff ?? 'quadratic', wallsHash });
  return bitmap;
};

// ─── API principal ────────────────────────────────────────────
/**
 * Dibuja la capa de iluminación completa con sombras dinámicas.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {object[]} lights
 * @param {object[]} walls
 * @param {object[]} openings
 * @param {object}   mapBounds     { x, y, w, h } en coords mundo
 * @param {boolean}  isGM
 * @param {number}   darkness      0–1
 * @param {number}   frameTime     ms (para animaciones)
 */
export const drawLightLayer = (
  ctx, lights, walls, openings, mapBounds, isGM, darkness = 0, frameTime = 0
) => {
  if (darkness <= 0 && lights.length === 0) return;

  const { x: bx, y: by, w: bw, h: bh } = mapBounds;
  const offW = Math.ceil(bw);
  const offH = Math.ceil(bh);
  if (offW <= 0 || offH <= 0) return;

  const off    = new OffscreenCanvas(offW, offH);
  const offCtx = off.getContext('2d');

  const darkAlpha = Math.max(0, Math.min(1, darkness));
  offCtx.fillStyle = `rgba(0,0,0,${darkAlpha})`;
  offCtx.fillRect(0, 0, offW, offH);

  if (darkAlpha <= 0 && lights.every(l => l.gmOnly && !isGM)) {
    ctx.drawImage(off, bx, by);
    return;
  }

  const hasWalls = walls.length > 0;

  offCtx.globalCompositeOperation = 'destination-out';

  for (const light of lights) {
    if (light.gmOnly && !isGM) continue;

    const intensity = animatedIntensity(light, frameTime);
    if (intensity <= 0) continue;

    // Coords relativas al offscreen
    const lx = light.x - bx;
    const ly = light.y - by;

    if (light.type === 'ambient') {
      offCtx.globalAlpha = intensity;
      offCtx.fillStyle   = '#000';
      offCtx.fillRect(0, 0, offW, offH);
      offCtx.globalAlpha = 1;
      continue;
    }

    // Obtener polígono FOV (con cache)
    let worldPolygon = null;
    if (hasWalls) {
      const pts = getCachedFOV(light, walls, openings, mapBounds);
      if (pts) {
        worldPolygon = pts.map(p => ({ x: p.x - bx, y: p.y - by }));
      }
    }

    if (light.type === 'cone') {
      drawConeLight(offCtx, lx, ly, light, intensity, worldPolygon);
    } else {
      drawPointLight(offCtx, lx, ly, light, intensity, worldPolygon);
    }
  }

  offCtx.globalCompositeOperation = 'source-over';
  ctx.save();
  ctx.drawImage(off, bx, by);
  ctx.restore();

  // ── Segunda pasada: tinte de color ─────────────────────────
  // Dibuja el color de cada luz con 'screen' blending para que
  // las luces de colores tensen el área visible sin opacar tokens.
  // Solo se aplica si hay luces con color no neutro.
  if (lights.some(l => l.color && l.color.toLowerCase() !== '#ffffff')) {
    drawColorTint(ctx, lights, walls, openings, mapBounds, isGM, frameTime);
  }
};

// ─── Tinte de color de las luces ─────────────────────────────
/**
 * Segunda pasada que aplica el color de cada luz sobre el área
 * iluminada usando globalCompositeOperation = 'screen'.
 * 'screen' aclara los píxeles existentes → da efecto de luz coloreada
 * sin bloquear los tokens ni la imagen de fondo.
 */
const drawColorTint = (ctx, lights, walls, openings, mapBounds, isGM, frameTime) => {
  const { x: bx, y: by, w: bw, h: bh } = mapBounds;
  const offW = Math.ceil(bw);
  const offH = Math.ceil(bh);

  const off    = new OffscreenCanvas(offW, offH);
  const offCtx = off.getContext('2d');
  offCtx.clearRect(0, 0, offW, offH);

  const hasWalls = walls.length > 0;

  for (const light of lights) {
    if (light.gmOnly && !isGM) continue;
    if (!light.color || light.color.toLowerCase() === '#ffffff') continue;
    if (light.type === 'ambient') continue;

    const intensity = animatedIntensity(light, frameTime);
    if (intensity <= 0) continue;

    const lx = light.x - bx;
    const ly = light.y - by;
    const r  = light.radius ?? 60;

    // Tinte más suave: máximo 35% de intensidad para no saturar
    const tintAlpha = Math.min(0.35, intensity * 0.35);

    // Polígono de sombra (cache)
    let polygon = null;
    if (hasWalls) {
      const pts = getCachedFOV(light, walls, openings, mapBounds);
      if (pts) polygon = pts.map(p => ({ x: p.x - bx, y: p.y - by }));
    }

    offCtx.save();

    if (polygon) {
      offCtx.beginPath();
      offCtx.moveTo(polygon[0].x, polygon[0].y);
      for (let i = 1; i < polygon.length; i++) offCtx.lineTo(polygon[i].x, polygon[i].y);
      offCtx.closePath();
      offCtx.clip();
    }

    // Gradiente radial de color
    const hex    = light.color;
    const h      = hex.replace('#', '');
    const r8     = parseInt(h.slice(0, 2), 16);
    const g8     = parseInt(h.slice(2, 4), 16);
    const b8     = parseInt(h.slice(4, 6), 16);

    const grad = offCtx.createRadialGradient(lx, ly, 0, lx, ly, r);
    grad.addColorStop(0,   `rgba(${r8},${g8},${b8},${tintAlpha.toFixed(3)})`);
    grad.addColorStop(0.6, `rgba(${r8},${g8},${b8},${(tintAlpha * 0.5).toFixed(3)})`);
    grad.addColorStop(1,   `rgba(${r8},${g8},${b8},0)`);

    offCtx.fillStyle = grad;
    offCtx.beginPath();
    offCtx.arc(lx, ly, r, 0, Math.PI * 2);
    offCtx.fill();
    offCtx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.drawImage(off, bx, by);
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
};

// ─── Luz puntual ──────────────────────────────────────────────
const drawPointLight = (offCtx, lx, ly, light, intensity, polygon) => {
  const falloffFn = FALLOFF[light.falloff ?? 'quadratic'] ?? FALLOFF.quadratic;
  const r         = light.radius ?? 60;

  offCtx.save();

  if (polygon) {
    // 1. Clip duro al polígono FOV (define la silueta de las sombras)
    offCtx.beginPath();
    offCtx.moveTo(polygon[0].x, polygon[0].y);
    for (let i = 1; i < polygon.length; i++) offCtx.lineTo(polygon[i].x, polygon[i].y);
    offCtx.closePath();
    offCtx.clip();
  }

  // 2. Gradiente radial con falloff (iluminación principal)
  const grad = offCtx.createRadialGradient(lx, ly, 0, lx, ly, r);
  addFalloffStops(grad, falloffFn, intensity);
  offCtx.fillStyle = grad;
  offCtx.beginPath();
  offCtx.arc(lx, ly, r, 0, Math.PI * 2);
  offCtx.fill();

  // 3. Penumbra: segunda pasada con gradiente más suave en los bordes del FOV
  //    Simula luz difusa que se filtra levemente alrededor de las esquinas.
  if (polygon) {
    drawPenumbra(offCtx, lx, ly, r, intensity, polygon);
  }

  offCtx.restore();
};

// ─── Luz cónica ───────────────────────────────────────────────
const drawConeLight = (offCtx, lx, ly, light, intensity, polygon) => {
  const falloffFn  = FALLOFF[light.falloff ?? 'quadratic'] ?? FALLOFF.quadratic;
  const r          = light.radius ?? 80;
  const angleDeg   = light.angle  ?? 0;
  const spreadDeg  = light.spread ?? 60;
  const angleRad   = (angleDeg  - 90) * Math.PI / 180;
  const spreadRad  = (spreadDeg / 2)  * Math.PI / 180;
  const startAngle = angleRad - spreadRad;
  const endAngle   = angleRad + spreadRad;

  offCtx.save();

  // Clip = intersección de FOV polygon Y sector cónico
  if (polygon) {
    offCtx.beginPath();
    offCtx.moveTo(polygon[0].x, polygon[0].y);
    for (let i = 1; i < polygon.length; i++) offCtx.lineTo(polygon[i].x, polygon[i].y);
    offCtx.closePath();
    offCtx.clip();
  }

  // Sector cónico como clip adicional
  offCtx.beginPath();
  offCtx.moveTo(lx, ly);
  offCtx.arc(lx, ly, r, startAngle, endAngle);
  offCtx.closePath();
  offCtx.clip();

  // Gradiente radial dentro del doble clip
  const grad = offCtx.createRadialGradient(lx, ly, 0, lx, ly, r);
  addFalloffStops(grad, falloffFn, intensity);
  offCtx.fillStyle = grad;
  offCtx.fillRect(lx - r, ly - r, r * 2, r * 2);

  // Penumbra en bordes del cono
  if (polygon) {
    drawPenumbra(offCtx, lx, ly, r, intensity * 0.35, polygon);
  }

  offCtx.restore();
};

// ─── Penumbra ─────────────────────────────────────────────────
/**
 * Dibuja una franja de luz difusa (penumbra) justo dentro de los
 * bordes del polígono FOV. Simula que la luz se "derrama" levemente
 * alrededor de las esquinas en lugar de cortar abruptamente.
 *
 * Técnica: segundo gradiente radial con radio ligeramente mayor,
 * con alpha muy reducido, sin clip — la transparencia del gradiente
 * se encarga de que solo sea visible cerca de los bordes.
 */
const drawPenumbra = (offCtx, lx, ly, r, intensity, polygon) => {
  const penumbraR = r * 1.08; // 8% más grande que el radio principal
  const penumbraAlpha = intensity * 0.18;
  if (penumbraAlpha < 0.01) return;

  // Dibujar solo dentro del polígono pero SIN clip para que se vea
  // en los bordes (el gradiente decae a 0 en el radio exterior)
  const grad = offCtx.createRadialGradient(lx, ly, r * 0.85, lx, ly, penumbraR);
  grad.addColorStop(0, `rgba(0,0,0,${penumbraAlpha.toFixed(3)})`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  offCtx.save();
  // Clip al polígono para no salir de la silueta de sombra
  offCtx.beginPath();
  offCtx.moveTo(polygon[0].x, polygon[0].y);
  for (let i = 1; i < polygon.length; i++) offCtx.lineTo(polygon[i].x, polygon[i].y);
  offCtx.closePath();
  offCtx.clip();

  offCtx.fillStyle = grad;
  offCtx.beginPath();
  offCtx.arc(lx, ly, penumbraR, 0, Math.PI * 2);
  offCtx.fill();
  offCtx.restore();
};

// ─── Helper: stops de falloff ─────────────────────────────────
const addFalloffStops = (grad, falloffFn, intensity, steps = 10) => {
  for (let i = 0; i <= steps; i++) {
    const t     = i / steps;
    const alpha = Math.max(0, Math.min(1, falloffFn(t) * intensity));
    grad.addColorStop(t, `rgba(0,0,0,${alpha.toFixed(3)})`);
  }
};

// ─── Animación de intensidad ──────────────────────────────────
const animatedIntensity = (light, frameTime) => {
  const base = light.intensity ?? 1;
  const anim = light.animation;
  if (!anim || anim.type === 'none') return base;

  const t     = frameTime / 1000;
  const speed = anim.speed ?? 0.5;
  const amp   = anim.amplitude ?? 0.2;

  switch (anim.type) {
    case 'flicker': {
      const noise = Math.sin(t * 17.3 * speed) * Math.cos(t * 11.7 * speed);
      return Math.max(0.05, base + noise * amp);
    }
    case 'pulse': {
      const wave = Math.sin(t * Math.PI * 2 * speed);
      return Math.max(0.05, base + wave * amp);
    }
    case 'wave': {
      const wave = (Math.sin(t * Math.PI * 2 * speed) + 1) / 2;
      return Math.max(0.05, base * (1 - amp) + wave * amp);
    }
    default:
      return base;
  }
};

// ─── Gizmos (solo GM en modo edición) ────────────────────────
export const drawLightGizmos = (ctx, lights, selectedLightId) => {
  if (!lights?.length) return;
  ctx.save();

  for (const light of lights) {
    const isSelected = light.id === selectedLightId;
    const color      = hexToRgba(light.color ?? '#ffa040', isSelected ? 0.9 : 0.5);
    const colorDim   = hexToRgba(light.color ?? '#ffa040', isSelected ? 0.35 : 0.18);
    const r          = light.radius ?? 60;

    // Círculo de radio
    ctx.beginPath();
    ctx.arc(light.x, light.y, r, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth   = isSelected ? 1.5 : 1;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Círculo interior de referencia
    ctx.beginPath();
    ctx.arc(light.x, light.y, r / 2, 0, Math.PI * 2);
    ctx.strokeStyle = colorDim;
    ctx.lineWidth   = 0.75;
    ctx.setLineDash([3, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Punto central
    ctx.beginPath();
    ctx.arc(light.x, light.y, isSelected ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle   = color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth   = 1.5;
    ctx.stroke();

    if (isSelected) {
      // Línea de radio con etiqueta
      ctx.beginPath();
      ctx.moveTo(light.x, light.y);
      ctx.lineTo(light.x + r, light.y);
      ctx.strokeStyle = colorDim;
      ctx.lineWidth   = 1;
      ctx.setLineDash([2, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font         = '10px monospace';
      ctx.textAlign    = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle    = color;
      ctx.fillText(`${Math.round(r)}px`, light.x + r + 4, light.y);
      ctx.textBaseline = 'alphabetic';
    }

    // Líneas de apertura para cono
    if (light.type === 'cone') {
      const baseAngle  = ((light.angle ?? 0) - 90) * Math.PI / 180;
      const halfSpread = ((light.spread ?? 60) / 2) * Math.PI / 180;
      for (const side of [-1, 1]) {
        const a = baseAngle + side * halfSpread;
        ctx.beginPath();
        ctx.moveTo(light.x, light.y);
        ctx.lineTo(light.x + Math.cos(a) * r, light.y + Math.sin(a) * r);
        ctx.strokeStyle = isSelected ? color : colorDim;
        ctx.lineWidth   = isSelected ? 1.5 : 1;
        ctx.stroke();
      }
    }
  }

  ctx.restore();
};

// ─── Hit-test ─────────────────────────────────────────────────
export const findLightAt = (px, py, lights, zoomFactor = 1) => {
  const CENTER_R = 10 / zoomFactor;
  const EDGE_TOL = 8  / zoomFactor;

  let closest = null;
  let minDist = Infinity;

  for (const light of lights) {
    const dx   = px - light.x;
    const dy   = py - light.y;
    const dist = Math.hypot(dx, dy);
    const r    = light.radius ?? 60;

    if (dist < CENTER_R) {
      if (dist < minDist) { minDist = dist; closest = { light, zone: 'center' }; }
      continue;
    }
    const edgeDist = Math.abs(dist - r);
    if (edgeDist < EDGE_TOL && dist < r + EDGE_TOL) {
      if (edgeDist < minDist) { minDist = edgeDist; closest = { light, zone: 'radius' }; }
    }
  }
  return closest;
};

// ─── Helpers ─────────────────────────────────────────────────
export const hexToRgba = (hex, alpha = 1) => {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
};

export const newLightId = () =>
  `light_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

export const defaultLight = (x, y, type = 'point') => ({
  id:          newLightId(),
  type,
  x,
  y,
  radius:      type === 'ambient' ? 0 : 60,
  intensity:   0.85,
  color:       '#ffa040',
  falloff:     'quadratic',
  angle:       0,
  spread:      60,
  temperature: 2800,
  animation:   { type: 'none', speed: 0.5, amplitude: 0.2 },
  gmOnly:      false,
});

export const LIGHT_PRESETS = {
  antorcha: { color: '#ffa040', intensity: 0.85, radius: 60,  falloff: 'quadratic', temperature: 2800, animation: { type: 'flicker', speed: 0.6, amplitude: 0.15 } },
  vela:     { color: '#ffcc80', intensity: 0.5,  radius: 30,  falloff: 'smooth',    temperature: 2200, animation: { type: 'flicker', speed: 0.4, amplitude: 0.1  } },
  luna:     { color: '#c8d8f0', intensity: 0.3,  radius: 200, falloff: 'linear',    temperature: 6000, animation: { type: 'none'                                  } },
  magia:    { color: '#a78bfa', intensity: 0.9,  radius: 80,  falloff: 'smooth',    temperature: 8000, animation: { type: 'pulse',   speed: 0.5, amplitude: 0.2  } },
  lava:     { color: '#ff4500', intensity: 1.0,  radius: 100, falloff: 'quadratic', temperature: 1500, animation: { type: 'wave',    speed: 0.3, amplitude: 0.25 } },
  sol:      { color: '#fff7cc', intensity: 1.0,  radius: 500, falloff: 'flat',      temperature: 5500, animation: { type: 'none'                                  } },
};
