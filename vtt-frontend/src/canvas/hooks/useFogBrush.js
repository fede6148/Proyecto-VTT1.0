// ── src/canvas/hooks/useFogBrush.js ───────────────────────────
import { useRef, useCallback } from 'react';
import { useMapStore } from '@/store/map.store';
import {
  emitSceneFogRevealArea,
  emitSceneFogHideArea,
} from '@/socket/emitters';

const isInBounds = (col, row, map) => (
  map && col >= 0 && row >= 0 && col < map.cols && row < map.rows
);

export function useFogBrush({ campaignId }) {
  const fogBrushRef = useRef(null);

  const emitFogCell = useCallback((col, row, tool) => {
    const { activeMap } = useMapStore.getState();
    if (!isInBounds(col, row, activeMap)) return;

    const area = { col, row, width: 1, height: 1 };

    if (tool === 'fog:reveal') {
      emitSceneFogRevealArea(campaignId, activeMap._id, area);
    } else if (tool === 'fog:hide') {
      emitSceneFogHideArea(campaignId, activeMap._id, area);
    }
  }, [campaignId]);

  const startFogBrush = useCallback((col, row, tool) => {
    fogBrushRef.current = { tool, lastCol: col, lastRow: row };
    emitFogCell(col, row, tool);
  }, [emitFogCell]);

  const updateFogBrush = useCallback((col, row) => {
    if (!fogBrushRef.current) return false;

    const { lastCol, lastRow, tool } = fogBrushRef.current;

    if (col !== lastCol || row !== lastRow) {
      emitFogCell(col, row, tool);
      fogBrushRef.current.lastCol = col;
      fogBrushRef.current.lastRow = row;
    }

    return true;
  }, [emitFogCell]);

  const clearFogBrush = useCallback(() => {
    fogBrushRef.current = null;
  }, []);

  return {
    fogBrushRef,
    emitFogCell,
    startFogBrush,
    updateFogBrush,
    clearFogBrush,
  };
}
