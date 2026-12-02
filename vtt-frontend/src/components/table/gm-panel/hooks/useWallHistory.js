// ── src/components/table/gm-panel/hooks/useWallHistory.js ────────
import React, { useRef, useCallback, useEffect } from 'react';
import { mapApi }      from '@/api/map.api';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';

const MAX = 50;

export function useWallHistory(campaignId) {
  const { setActiveMap } = useMapStore();

  const [canUndo, setCanUndo] = React.useState(false);

  const undoStack = useRef([]);
  const redoStack = useRef([]);

  const saveSnapshot = useCallback(() => {
    const map = useMapStore.getState().activeMap;
    if (!map) return;
    const snap = {
      walls:    (map.walls    ?? []).map(w => ({ ...w })),
      openings: (map.openings ?? []).map(o => ({ ...o })),
    };
    undoStack.current.push(snap);
    if (undoStack.current.length > MAX) undoStack.current.shift();
    redoStack.current = [];
    setCanUndo(true);
  }, []);

  useEffect(() => {
    useUiStore.getState().registerWallSnapshotCb(saveSnapshot);
    return () => useUiStore.getState().unregisterWallSnapshotCb();
  }, [saveSnapshot]);

  const undo = useCallback(() => {
    const snap = undoStack.current.pop();
    if (!snap) return;
    const map = useMapStore.getState().activeMap;
    if (!map) return;
    redoStack.current.push({
      walls:    (map.walls    ?? []).map(w => ({ ...w })),
      openings: (map.openings ?? []).map(o => ({ ...o })),
    });
    setActiveMap({ ...map, walls: snap.walls, openings: snap.openings });
    setCanUndo(undoStack.current.length > 0);
  }, [setActiveMap]);

  const save = useCallback(async () => {
    const map = useMapStore.getState().activeMap;
    if (!map) return;
    const { addToast } = useUiStore.getState();
    try {
      await mapApi.update(campaignId, map._id, {
        walls:    map.walls    ?? [],
        openings: map.openings ?? [],
      });
      addToast('Paredes guardadas', 'success');
    } catch {
      addToast('Error al guardar paredes', 'error');
    }
  }, [campaignId]);

 
  return { saveSnapshot, undo, canUndo, save };
}
