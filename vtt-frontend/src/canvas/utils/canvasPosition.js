// ── src/canvas/utils/canvasPosition.js ───────────────────────

export function getCanvasPos(canvas, e) {
  const rect = canvas.getBoundingClientRect();

  return {
    mx: e.clientX - rect.left,
    my: e.clientY - rect.top,
  };
}

export function screenToWorld(camera, mx, my) {
  return {
    wx: (mx - camera.x) / camera.zoom,
    wy: (my - camera.y) / camera.zoom,
  };
}

export function screenToCell(camera, layout, mx, my) {
  const wx = (mx - camera.x) / camera.zoom;
  const wy = (my - camera.y) / camera.zoom;

  if (!layout) {
    return { col: 0, row: 0 };
  }

  return {
    col: Math.floor((wx - layout.offsetX) / layout.cellW),
    row: Math.floor((wy - layout.offsetY) / layout.cellH),
  };
}