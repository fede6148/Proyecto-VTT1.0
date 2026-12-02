// src/game/fog/fog.renderer.js

const VISIBLE = 2;
const EXPLORED = 1;

export function drawSceneFog(ctx, fogGrid, options = {}) {
  if (!ctx || !fogGrid?.length) return;

  const {
    cols,
    rows,
    cellW,
    cellH,
    offsetX = 0,
    offsetY = 0,
    hiddenColor = 'rgba(0,0,0,0.95)',
    exploredColor = 'rgba(0,0,0,0.58)',
  } = options;

  if (!cols || !rows || !cellW || !cellH) return;

  ctx.save();

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const value = fogGrid[r * cols + c];

      // 2 = visible actual
      if (value === VISIBLE) continue;

      // 1 = explorado, 0 = oculto
      ctx.fillStyle = value === EXPLORED ? exploredColor : hiddenColor;
      ctx.fillRect(
        offsetX + c * cellW,
        offsetY + r * cellH,
        cellW,
        cellH
      );
    }
  }

  ctx.restore();
}
