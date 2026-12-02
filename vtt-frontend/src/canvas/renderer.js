// ── src/canvas/renderer.js ─────────────────────────────────────
/**
 * Capas en orden:
 *   1. Fondo (imagen / color)
 *   2. Grilla
 *   3. Tokens
 *   4. Niebla de guerra + FOV dinámico
 *   5. Paredes + aperturas  (solo GM o modo edición)
 *   6. UI (medición, calibración, pared en progreso)
 */

import { drawLightLayer, drawLightGizmos } from './light.engine';
import { openingToSegment } from './geometry.engine';
import { drawSceneFog } from '../game/fog/fog.renderer.js';
import { drawToken } from './renderers/token.renderer';

const CELL_SIZE = 64;

export const IMAGE_CACHE = {};

const MEASURE_COLOR = '#ff6a00';

const getImage = (url) => {
  if (!url) return null;

  const entry = IMAGE_CACHE[url];
  if (entry) return entry.ready ? entry : null;

  const img = new Image();
  img.crossOrigin = 'anonymous';

  IMAGE_CACHE[url] = { img, ready: false, w: 0, h: 0 };

  img.onload = () => {
    IMAGE_CACHE[url].ready = true;
    IMAGE_CACHE[url].w = img.naturalWidth;
    IMAGE_CACHE[url].h = img.naturalHeight;
  };

  img.onerror = () => console.warn('[Renderer] Error cargando imagen:', url);
  img.src = url;

  return null;
};

export const getMapLayout = (activeMap, bgEntry = null) => {
  const cols = activeMap?.cols ?? 30;
  const rows = activeMap?.rows ?? 20;
  const gridW = cols * CELL_SIZE;
  const gridH = rows * CELL_SIZE;

  if (!bgEntry?.ready) {
    return {
      offsetX: 0,
      offsetY: 0,
      cellW: CELL_SIZE,
      cellH: CELL_SIZE,
      imgW: gridW,
      imgH: gridH,
    };
  }

  const scale = Math.min(gridW / bgEntry.w, gridH / bgEntry.h);
  const imgW = bgEntry.w * scale;
  const imgH = bgEntry.h * scale;
  const offsetX = (gridW - imgW) / 2;
  const offsetY = (gridH - imgH) / 2;

  return {
    offsetX,
    offsetY,
    cellW: imgW / cols,
    cellH: imgH / rows,
    imgW,
    imgH,
  };
};

// ── Frame principal ───────────────────────────────────────────
export const renderFrame = (ctx, canvas, camera, mapState, uiState) => {
  const { width, height } = canvas;

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0d0d12';
  ctx.fillRect(0, 0, width, height);

  const { activeMap, tokens, fogGrid, fogCols, fogRows } = mapState;

  if (!activeMap) {
    drawNoMap(ctx, width, height);
    return;
  }

  ctx.save();
  ctx.translate(camera.x, camera.y);
  ctx.scale(camera.zoom, camera.zoom);

  const cols = uiState.previewGrid?.cols ?? activeMap.cols ?? 30;
  const rows = uiState.previewGrid?.rows ?? activeMap.rows ?? 20;

  const bgUrl = activeMap.imageUrl ?? null;
  const bgEntry = getImage(bgUrl);
  const layout = getMapLayout(activeMap, bgEntry);

  const { offsetX, offsetY, imgW, imgH } = layout;
  const cellW = imgW / cols;
  const cellH = imgH / rows;

  const imgOffX = activeMap.imageOffsetX ?? 0;
  const imgOffY = activeMap.imageOffsetY ?? 0;

  const walls = activeMap.walls ?? [];
  const openings = activeMap.openings ?? [];
  const isGM = uiState.isGM ?? false;

  // ── 1. Fondo ─────────────────────────────────────────────────
  if (bgEntry?.ready) {
    ctx.fillStyle = '#111118';
    ctx.fillRect(0, 0, cols * CELL_SIZE, rows * CELL_SIZE);
    ctx.drawImage(
      bgEntry.img,
      offsetX + imgOffX,
      offsetY + imgOffY,
      imgW,
      imgH
    );
  } else {
    ctx.fillStyle = '#1a1a24';
    ctx.fillRect(0, 0, cols * CELL_SIZE, rows * CELL_SIZE);

    if (bgUrl) {
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      ctx.font = '13px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        'Cargando imagen…',
        (cols * CELL_SIZE) / 2,
        (rows * CELL_SIZE) / 2
      );
      ctx.textBaseline = 'alphabetic';
    }
  }

  // ── 2. Grilla ────────────────────────────────────────────────
  drawGrid(ctx, cols, rows, cellW, cellH, offsetX, offsetY, !!uiState.previewGrid);

// ── 3. Tokens ────────────────────────────────────────────────
const selectedId = mapState.selectedTokenId;
const selectedTokenIds = (mapState.selectedTokenIds ?? []).map(String);
const selectedTokensForCounter = selectedTokenIds
  .map((id) => tokens?.[String(id)])
  .filter((token) => token && token.col != null);
const collisionPreview = uiState.collisionPreview ?? null;
const currentTurnTokenId = uiState.currentTurnTokenId ?? null;

Object.values(tokens ?? {}).forEach((token) => {
  if (!token || token.col == null) return;

  const tokenId = String(token._id ?? token.id ?? '');
  const isCurrentTurn =
    currentTurnTokenId &&
    tokenId === String(currentTurnTokenId);

  const isMultiSelected = selectedTokenIds.includes(tokenId);

  drawToken(
    ctx,
    token,
    cellW,
    cellH,
    offsetX,
    offsetY,
    selectedId === tokenId,
    getImage,
    collisionPreview,
    isCurrentTurn,
    isMultiSelected
  );
});

if (
  selectedTokensForCounter.length >= 2 &&
  !uiState.boxSelect &&
  !collisionPreview?.isGroup
) {
  drawSelectedGroupCounter(
    ctx,
    selectedTokensForCounter,
    cellW,
    cellH,
    offsetX,
    offsetY
  );
}

  // ── 4. Iluminación ───────────────────────────────────────────
  const lights = activeMap.lights ?? [];
  const darkness = activeMap.settings?.darkness ?? 0;

  if (darkness > 0 || lights.length > 0) {
    const mapBoundsLight = {
      x: offsetX + imgOffX,
      y: offsetY + imgOffY,
      w: imgW,
      h: imgH,
    };

    drawLightLayer(
      ctx,
      lights,
      walls,
      openings,
      mapBoundsLight,
      isGM,
      darkness,
      performance.now()
    );
  }

  // ── 4b. Fog backend ─────────────────────────────────────────
  // J.4.3:
  // El GM no debe quedar tapado por la niebla del jugador.
  // El fog backend-authoritative se renderiza sólo para jugadores.
  if (!isGM && fogGrid?.length && fogCols > 0 && fogRows > 0) {
    drawSceneFog(ctx, fogGrid, {
      cols: fogCols,
      rows: fogRows,
      cellW,
      cellH,
      offsetX,
      offsetY,
      // Hotfix seguro:
      // El smooth visual se deja apagado hasta implementar versión optimizada.
      smooth: false,
    });
  }

  // ── 5. Paredes y aperturas solo GM ──────────────────────────
  if (isGM && walls.length > 0) {
    drawWalls(ctx, walls, openings, uiState.isEditingMap ?? false);
  }

  // ── 6. UI ────────────────────────────────────────────────────
  if (uiState.measureStart && uiState.measureCurrent) {
    drawMeasure(
      ctx,
      uiState.measureStart,
      uiState.measureCurrent,
      cellW,
      cellH,
      offsetX,
      offsetY
    );
  }

  if (uiState.gridCalibration?.rect) {
    drawGridCalibration(ctx, uiState.gridCalibration.rect);
  }

  if (uiState.wallInProgress) {
    drawWallInProgress(ctx, uiState.wallInProgress);
  }

  if (
    isGM &&
    lights.length > 0 &&
    (uiState.isEditingMap || uiState.activeTool?.startsWith('light'))
  ) {
    drawLightGizmos(ctx, lights, uiState.selectedLightId ?? null);
  }

  if (uiState.openingInProgress) {
    drawOpeningInProgress(ctx, uiState.openingInProgress, walls);
  }

  if (uiState.boxSelect) {
    drawBoxSelect(ctx, uiState.boxSelect);
  }

  if (isGM && uiState.activeTool === 'wall:edit' && walls.length > 0) {
    drawWallVertices(ctx, walls);
  }

  ctx.restore();
};

// ── Helpers ───────────────────────────────────────────────────

function drawSelectedGroupCounter(
  ctx,
  selectedTokens,
  cellW,
  cellH,
  offsetX,
  offsetY
) {
  if (!Array.isArray(selectedTokens) || selectedTokens.length < 2) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  selectedTokens.forEach((token) => {
    const size = Math.max(1, parseInt(token.sizeInCells, 10) || 1);
    const x0 = offsetX + Number(token.col ?? 0) * cellW;
    const y0 = offsetY + Number(token.row ?? 0) * cellH;
    const x1 = x0 + size * cellW;
    const y1 = y0 + size * cellH;

    minX = Math.min(minX, x0);
    minY = Math.min(minY, y0);
    maxX = Math.max(maxX, x1);
    maxY = Math.max(maxY, y1);
  });

  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(maxY)
  ) {
    return;
  }

  const count = selectedTokens.length;
  const text = `${count} seleccionados`;

  ctx.save();

  ctx.font = 'bold 10.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const metrics = ctx.measureText(text);
  const padX = 10;
  const badgeW = Math.max(92, metrics.width + padX * 2 + 10);
  const badgeH = 22;

  const groupCenterX = (minX + maxX) / 2;
  const groupW = maxX - minX;
  const groupH = maxY - minY;

  const hasRoomAbove = minY - badgeH - 12 >= offsetY + 4;
  const y = hasRoomAbove
    ? minY - badgeH / 2 - 10
    : maxY + badgeH / 2 + 10;

  // Mantenerlo centrado al grupo, pero no permitir que se vaya demasiado
  // hacia la izquierda si el grupo está contra el borde del mapa.
  const mapLeft = offsetX + 6;
  const x = Math.max(mapLeft + badgeW / 2, groupCenterX);
  const badgeX = x - badgeW / 2;
  const badgeY = y - badgeH / 2;

  // Pequeño conector visual hacia el grupo.
  const pointerY = hasRoomAbove
    ? badgeY + badgeH
    : badgeY;

  const pointerTargetY = hasRoomAbove
    ? Math.max(minY - 2, pointerY)
    : Math.min(maxY + 2, pointerY);

  ctx.beginPath();
  ctx.moveTo(x, pointerY);
  ctx.lineTo(x, pointerTargetY);
  ctx.strokeStyle = 'rgba(96,165,250,0.42)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.shadowColor = 'rgba(0,0,0,0.72)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = 'rgba(14,18,28,0.94)';
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 999);
  ctx.fill();

  ctx.shadowBlur = 0;

  const grd = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY);
  grd.addColorStop(0, 'rgba(96,165,250,0.95)');
  grd.addColorStop(0.58, 'rgba(96,165,250,0.62)');
  grd.addColorStop(1, 'rgba(200,150,60,0.72)');

  ctx.strokeStyle = grd;
  ctx.lineWidth = 1.25;
  roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 999);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(badgeX + 12, y, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(96,165,250,0.98)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(badgeX + 12, y, 6.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(96,165,250,0.2)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#dbeafe';
  ctx.fillText(text, x + 5, y + 0.5);

  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);

  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawNoMap(ctx, w, h) {
  ctx.fillStyle = 'rgba(200,150,60,0.6)';
  ctx.font = '14px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Sin mapa activo — el GM debe activar un mapa', w / 2, h / 2);
  ctx.textBaseline = 'alphabetic';
}

function drawGrid(ctx, cols, rows, cellW, cellH, offsetX, offsetY, isPreview = false) {
  ctx.beginPath();

  for (let c = 0; c <= cols; c++) {
    const x = offsetX + c * cellW;
    ctx.moveTo(x, offsetY);
    ctx.lineTo(x, offsetY + rows * cellH);
  }

  for (let r = 0; r <= rows; r++) {
    const y = offsetY + r * cellH;
    ctx.moveTo(offsetX, y);
    ctx.lineTo(offsetX + cols * cellW, y);
  }

  if (isPreview) {
    ctx.strokeStyle = 'rgba(240,192,64,0.7)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240,192,64,0.3)';
    ctx.lineWidth = 0.75;
    ctx.stroke();

    ctx.fillStyle = 'rgba(240,192,64,0.9)';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(`${cols} × ${rows}`, offsetX + 6, offsetY + 6);
    ctx.textBaseline = 'alphabetic';
  } else {
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 0.75;
    ctx.stroke();
  }
}

function drawWalls(ctx, walls, openings, isEditingMap) {
  if (!walls?.length) return;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const alpha = isEditingMap ? 1.0 : 0.35;

  walls.forEach((wall) => {
    const wallOpenings = (openings ?? [])
      .filter((opening) => opening.wallId === wall.id)
      .sort((a, b) => a.t1 - b.t1);

    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.strokeStyle = `rgba(0,0,0,${0.8 * alpha})`;
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(wall.x1, wall.y1);
    ctx.lineTo(wall.x2, wall.y2);
    ctx.strokeStyle = `rgba(239,68,68,${alpha})`;
    ctx.lineWidth = 3;
    ctx.stroke();

    if (isEditingMap) {
      [
        { x: wall.x1, y: wall.y1 },
        { x: wall.x2, y: wall.y2 },
      ].forEach((pt) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#ef4444';
        ctx.fill();
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });
    }

    wallOpenings.forEach((opening) => {
      const seg = openingToSegment(wall, opening);
      const isDoor = opening.type === 'door';
      const isOpen = opening.open;
      const isLocked = opening.locked;

      const color = isDoor
        ? isOpen ? '#4ade80' : '#fbbf24'
        : '#60a5fa';

      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.strokeStyle = `rgba(0,0,0,${0.8 * alpha})`;
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.strokeStyle = isOpen
        ? `rgba(74,222,128,${alpha})`
        : `rgba(251,191,36,${alpha})`;
      ctx.lineWidth = 3;
      ctx.setLineDash(isDoor ? [] : [4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);

      if (isEditingMap) {
        const mx = (seg.x1 + seg.x2) / 2;
        const my = (seg.y1 + seg.y2) / 2;

        ctx.beginPath();
        ctx.arc(mx, my, 8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(15,15,20,0.85)';
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = color;
        ctx.fillText(isLocked ? '🔒' : isDoor ? isOpen ? '○' : '●' : '◇', mx, my);
        ctx.textBaseline = 'alphabetic';
      }
    });
  });

  ctx.restore();
}

function drawWallInProgress(ctx, wall) {
  const { x1, y1, x2, y2 } = wall;

  ctx.save();
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.strokeStyle = 'rgba(239,68,68,0.7)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 4]);
  ctx.stroke();
  ctx.setLineDash([]);

  [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ].forEach((pt) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(239,68,68,0.7)';
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  ctx.restore();
}

function drawMeasure(ctx, start, current, cellW, cellH, offsetX, offsetY) {
  const type = start.type ?? 'line';

  const x0 = start.wx ?? offsetX + (start.col + 0.5) * cellW;
  const y0 = start.wy ?? offsetY + (start.row + 0.5) * cellH;
  const x1 = current.wx ?? offsetX + (current.col + 0.5) * cellW;
  const y1 = current.wy ?? offsetY + (current.row + 0.5) * cellH;

  const cellDist = Math.sqrt((x1 - x0) ** 2 + (y1 - y0) ** 2) / cellW;
  const feet = Math.round((cellDist * 5) / 5) * 5;

  ctx.save();

  switch (type) {
    case 'line': {
      ctx.setLineDash([8, 5]);

      ctx.strokeStyle = '#000';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      ctx.strokeStyle = MEASURE_COLOR;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      ctx.setLineDash([]);

      measureDot(ctx, x0, y0);
      measureDot(ctx, x1, y1);
      measureLabel(ctx, (x0 + x1) / 2, (y0 + y1) / 2 - 14, `${feet} ft`);
      break;
    }

    case 'circle': {
      const cx = offsetX + (start.col + 0.5) * cellW;
      const cy = offsetY + (start.row + 0.5) * cellH;
      const r = Math.sqrt((x1 - cx) ** 2 + (y1 - cy) ** 2);
      const radiusFt = Math.round((r / cellW * 5) / 5) * 5;

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.fillStyle = `${MEASURE_COLOR}22`;
      ctx.fill();

      ctx.strokeStyle = MEASURE_COLOR;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      measureDot(ctx, cx, cy);
      measureLabel(ctx, cx, cy - r - 10, `r = ${radiusFt} ft`);
      break;
    }

    case 'square': {
      const sx = offsetX + start.col * cellW;
      const sy = offsetY + start.row * cellH;
      const w = x1 - sx;
      const h = y1 - sy;

      ctx.fillStyle = `${MEASURE_COLOR}22`;
      ctx.fillRect(sx, sy, w, h);

      ctx.strokeStyle = '#000';
      ctx.lineWidth = 5;
      ctx.strokeRect(sx, sy, w, h);

      ctx.strokeStyle = MEASURE_COLOR;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx, sy, w, h);

      const wFt = Math.abs(Math.round((w / cellW * 5) / 5) * 5);
      const hFt = Math.abs(Math.round((h / cellH * 5) / 5) * 5);

      measureLabel(ctx, sx + w / 2, sy + h / 2, `${wFt}×${hFt} ft`);
      break;
    }

    case 'cone': {
      const cx = offsetX + (start.col + 0.5) * cellW;
      const cy = offsetY + (start.row + 0.5) * cellH;
      const len = Math.sqrt((x1 - cx) ** 2 + (y1 - cy) ** 2);
      const angle = Math.atan2(y1 - cy, x1 - cx);
      const half = ((start.coneAngle ?? 45) * Math.PI) / 180 / 2;
      const lenFt = Math.round((len / cellW * 5) / 5) * 5;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, len, angle - half, angle + half);
      ctx.closePath();

      ctx.fillStyle = `${MEASURE_COLOR}22`;
      ctx.fill();

      ctx.strokeStyle = '#000';
      ctx.lineWidth = 5;
      ctx.stroke();

      ctx.strokeStyle = MEASURE_COLOR;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      measureDot(ctx, cx, cy);
      measureLabel(
        ctx,
        cx + Math.cos(angle) * len * 0.7,
        cy + Math.sin(angle) * len * 0.7 - 14,
        `${lenFt} ft`
      );
      break;
    }

    default:
      break;
  }

  ctx.restore();
}

function measureDot(ctx, x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.fillStyle = MEASURE_COLOR;
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function measureLabel(ctx, x, y, text) {
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const w = ctx.measureText(text).width + 10;

  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.beginPath();

  if (ctx.roundRect) {
    ctx.roundRect(x - w / 2, y - 10, w, 20, 4);
    ctx.fill();
  } else {
    ctx.fillRect(x - w / 2, y - 10, w, 20);
  }

  ctx.fillStyle = MEASURE_COLOR;
  ctx.fillText(text, x, y);
  ctx.textBaseline = 'alphabetic';
}

function drawGridCalibration(ctx, rect) {
  const { x, y, w, h } = rect;
  if (w < 2 || h < 2) return;

  ctx.save();

  ctx.fillStyle = 'rgba(96,165,250,0.15)';
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = '#000';
  ctx.lineWidth = 4;
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = '#60a5fa';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);

  const cs = 8;

  [
    [x, y],
    [x + w, y],
    [x, y + h],
    [x + w, y + h],
  ].forEach(([cx, cy]) => {
    ctx.beginPath();
    ctx.moveTo(cx - cs, cy);
    ctx.lineTo(cx + cs, cy);
    ctx.moveTo(cx, cy - cs);
    ctx.lineTo(cx, cy + cs);

    ctx.strokeStyle = '#000';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = '#60a5fa';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  const lbl = `${Math.round(w)} × ${Math.round(h)} px`;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';

  const tw = ctx.measureText(lbl).width;

  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(x, y - 18, tw + 8, 18);

  ctx.fillStyle = '#60a5fa';
  ctx.fillText(lbl, x + 4, y - 3);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

function drawOpeningInProgress(ctx, op, walls) {
  const wall = walls?.find((w) => w.id === op.wallId);
  if (!wall) return;

  const p1 = {
    x: wall.x1 + op.t1 * (wall.x2 - wall.x1),
    y: wall.y1 + op.t1 * (wall.y2 - wall.y1),
  };

  const p2 = {
    x: wall.x1 + op.t2 * (wall.x2 - wall.x1),
    y: wall.y1 + op.t2 * (wall.y2 - wall.y1),
  };

  const isDoor = op.type === 'door';
  const color = isDoor ? 'rgba(251,191,36,0.85)' : 'rgba(96,165,250,0.85)';

  ctx.save();
  ctx.lineCap = 'round';

  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.setLineDash([6, 3]);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.beginPath();
  ctx.arc(p1.x, p1.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(p2.x, p2.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;

  ctx.font = '11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = color;
  ctx.fillText(isDoor ? '🚪 Puerta' : '🪟 Ventana', mx, my - 6);
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

function drawBoxSelect(ctx, rect) {
  const { x0, y0, x1, y1 } = rect;
  const x = Math.min(x0, x1);
  const y = Math.min(y0, y1);
  const w = Math.abs(x1 - x0);
  const h = Math.abs(y1 - y0);

  if (w < 2 || h < 2) return;

  ctx.save();

  ctx.fillStyle = 'rgba(167,139,250,0.1)';
  ctx.strokeStyle = 'rgba(167,139,250,0.8)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 3]);

  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  ctx.setLineDash([]);
  ctx.restore();
}

function drawWallVertices(ctx, walls) {
  ctx.save();

  for (const wall of walls) {
    for (const [px, py] of [
      [wall.x1, wall.y1],
      [wall.x2, wall.y2],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, 8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239,68,68,0.15)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}