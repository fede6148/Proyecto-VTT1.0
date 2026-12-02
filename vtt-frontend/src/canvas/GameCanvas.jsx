// ── src/canvas/GameCanvas.jsx ──────────────────────────────────
import { useRef, useEffect, useCallback, useState } from 'react';
import { useMapStore }      from '@/store/map.store';
import { useUiStore }       from '@/store/ui.store';
import { useAuthStore }     from '@/store/auth.store';
import { useCameraStore }   from '@/store/camera.store';
import {
  emitPing,
  emitMapSync,
  emitWallAdd,
  emitWallDelete,
  emitOpeningToggle,
  emitOpeningAdd,
  emitOpeningDelete,
} from '@/socket/emitters';
import { assetApi }  from '@/api/asset.api';
import { mapApi }    from '@/api/map.api';
import { renderFrame, getMapLayout, IMAGE_CACHE } from './renderer';
import { createCamera }  from './camera';
import { findOpeningAt, findWallAt }                  from './collision.engine';
import { findLightAt, defaultLight, invalidateLightCache } from './light.engine';
import { findRegionAt } from './region.engine';
import { useRegionStore } from '@/store/region.store';
import { emitRegionAdd, emitRegionDelete } from '@/socket/emitters';
import { pointToSegment, pointOnSegment }             from './geometry.engine';
import { CreateTokenModal, TokenInfoPanel, TokenContextMenu } from '@/components/table/panels/TokenPanel';
import styles from './GameCanvas.module.css';
import { useCanvasKeyboard } from './hooks/useCanvasKeyboard';
import { useTokenDrag } from './hooks/useTokenDrag';
import { useFogBrush } from './hooks/useFogBrush';
import { useWallTools } from './hooks/useWallTools';
import { useRegionTools } from './hooks/useRegionTools';
import { useLightTools } from './hooks/useLightTools';
import { useCompendiumStore } from '@/store/compendium.store';
import { useInitiativeStore } from '@/store/initiative.store';

// ─── Constantes ───────────────────────────────────────────────
const VERTEX_HIT_RADIUS = 10; // px pantalla para hit-test de vértices
const TOKEN_BOX_SELECT_THRESHOLD = 6; // px pantalla antes de activar box-select
const RIGHT_PAN_CLICK_THRESHOLD = 6; // px pantalla para distinguir click derecho vs pan
const CAMERA_TWEEN_DURATION_MS = 2000;

const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

const getCurrentTurnCombatant = () => {
  const initiative = useInitiativeStore.getState();

  if (!initiative?.active) return null;

  return initiative.combatants?.[initiative.currentIdx] ?? null;
};

const getCurrentTurnTokenId = () => {
  const current = getCurrentTurnCombatant();

  return current?.tokenId ?? current?.id ?? null;
};

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

const getTokenOwnerId = (token = {}) => (
  token.ownerId ??
  token.owner?._id ??
  token.owner?.id ??
  token.userId ??
  token.user?._id ??
  token.user?.id ??
  null
);

const userOwnsToken = (user, token = {}) => {
  const userId = user?._id ?? user?.id;

  if (!userId) return false;

  return sameId(getTokenOwnerId(token), userId);
};

const countOwnedTokensOnMap = (user, tokens = {}) => {
  return Object.values(tokens ?? {}).filter(token =>
    userOwnsToken(user, token)
  ).length;
};


export function GameCanvas({ campaignId, isGM }) {
  const canvasRef    = useRef(null);
  const cameraRef    = useRef(createCamera());
  const animFrameRef = useRef(null);

  // Cámara persistida por campaña + mapa.
  // Se guarda solo cuando termina una interacción del mouse.
  const currentMapIdRef   = useRef(null);
  const wheelSaveTimerRef = useRef(null);
  const lastAutoCenteredTurnRef = useRef(null);
  const cameraTweenRef = useRef(null);

  // ── Refs locales no extraídas todavía ─────────────────────────
  const isPanRef      = useRef(false);
  const lastPosRef    = useRef({ x: 0, y: 0 });
  const tokenBoxSelectRef = useRef(null);
  const rightPanRef = useRef(null);
  const measureRef    = useRef(null);
  const gridCalibRef  = useRef(null);
  const imgMoveRef    = useRef(null);

  const { user } = useAuthStore();

  const [createModal, setCreateModal] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [dropping, setDropping]       = useState(false);
  const [uploadMsg, setUploadMsg]     = useState('');

  const activeMapId = useMapStore((s) => s.activeMap?._id ?? s.activeMap?.id ?? null);
  const spawnAreaSelection = useUiStore((s) => s.spawnAreaSelection);
  const centerCurrentTurnRequestId = useUiStore((s) => s.centerCurrentTurnRequestId);
  const centerMapCellRequest = useUiStore((s) => s.centerMapCellRequest);
  const getCamera   = useCameraStore((s) => s.getCamera);
  const setCamera   = useCameraStore((s) => s.setCamera);
  const hasCamera   = useCameraStore((s) => s.hasCamera);

  // ── Layout helper ─────────────────────────────────────────────
  const getLayout = useCallback(() => {
    const { activeMap } = useMapStore.getState();
    if (!activeMap) return null;
    const bgUrl   = activeMap.imageUrl ?? null;
    const bgEntry = bgUrl ? (IMAGE_CACHE[bgUrl] ?? null) : null;
    const base    = getMapLayout(activeMap, bgEntry);
    const uiState = useUiStore.getState();
    const cols = uiState.previewGrid?.cols ?? activeMap.cols;
    const rows = uiState.previewGrid?.rows ?? activeMap.rows;
    return {
      cellW:   base.imgW / cols,
      cellH:   base.imgH / rows,
      offsetX: base.offsetX + (activeMap.imageOffsetX ?? 0),
      offsetY: base.offsetY + (activeMap.imageOffsetY ?? 0),
      imgW:    base.imgW,
      imgH:    base.imgH,
      cols,
      rows,
    };
  }, []);

  const {
    dragRef,
    startTokenDrag,
    updateTokenDrag,
    endTokenDrag,
  } = useTokenDrag({ campaignId, getLayout });

  const {
    startFogBrush,
    updateFogBrush,
    clearFogBrush,
  } = useFogBrush({ campaignId });

  const {
    wallDrawRef,
    wallEditRef,
    boxSelectRef,
    boxDeleteRef,
    openingRef,
  } = useWallTools();

  const {
    regionDrawRef,
    regionPolyRef,
  } = useRegionTools();

  const { lightDragRef } = useLightTools();

  // ── Render loop ───────────────────────────────────────────────
  const startLoop = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const loop = () => {
      const mapState = {
        ...useMapStore.getState(),
        regions:        useRegionStore.getState().regions,
        selectedRegionId: useRegionStore.getState().selectedRegionId,
        regionDrawRef:  regionDrawRef.current,
        regionPolyRef:  regionPolyRef.current,
      };
  renderFrame(ctx, canvas, cameraRef.current, mapState, {
    ...useUiStore.getState(),
    collisionPreview: dragRef.current?.collisionPreview ?? null,
    currentTurnTokenId: getCurrentTurnTokenId(),
  });      
    animFrameRef.current = requestAnimationFrame(loop);
    };
    animFrameRef.current = requestAnimationFrame(loop);
  }, []);

  const centerCamera = useCallback((activeMap, persist = true) => {
    const canvas = canvasRef.current;
    if (!canvas || !activeMap || canvas.width === 0) return;

    const mapId = activeMap._id ?? activeMap.id;
    if (!mapId) return;

    const bgUrl   = activeMap.imageUrl ?? null;
    const bgEntry = bgUrl ? (IMAGE_CACHE[bgUrl] ?? null) : null;
    const layout  = getMapLayout(activeMap, bgEntry);
    const gridW   = layout.cellW * activeMap.cols;
    const gridH   = layout.cellH * activeMap.rows;

    const nextCamera = {
      x:    (canvas.width  - gridW) / 2,
      y:    (canvas.height - gridH) / 2,
      zoom: 1,
    };

    cameraRef.current = nextCamera;
    currentMapIdRef.current = mapId;

    if (persist && campaignId) {
      setCamera(campaignId, mapId, nextCamera);
    }
  }, [campaignId, setCamera]);


  const centerCameraOnCell = useCallback((activeMap, col, row, persist = true) => {
    const canvas = canvasRef.current;
    if (!canvas || !activeMap || canvas.width === 0 || canvas.height === 0) return;

    const layout = getLayout();
    if (!layout) return;

    const mapId = activeMap._id ?? activeMap.id;
    if (!mapId) return;

    const safeCol = Math.max(0, Math.min((activeMap.cols ?? 1) - 1, Number.parseInt(col, 10) || 0));
    const safeRow = Math.max(0, Math.min((activeMap.rows ?? 1) - 1, Number.parseInt(row, 10) || 0));

    const wx = layout.offsetX + (safeCol + 0.5) * layout.cellW;
    const wy = layout.offsetY + (safeRow + 0.5) * layout.cellH;

    const zoom = cameraRef.current.zoom ?? 1;

    const nextCamera = {
      x: canvas.width / 2 - wx * zoom,
      y: canvas.height / 2 - wy * zoom,
      zoom,
    };

    cameraRef.current = nextCamera;
    currentMapIdRef.current = mapId;

    if (persist && campaignId) {
      setCamera(campaignId, mapId, nextCamera);
    }
  }, [campaignId, getLayout, setCamera]);

  const animateCameraToCell = useCallback((activeMap, col, row, persist = false) => {
    const canvas = canvasRef.current;
    if (!canvas || !activeMap || canvas.width === 0 || canvas.height === 0) return;

    const layout = getLayout();
    if (!layout) return;

    const mapId = activeMap._id ?? activeMap.id;
    if (!mapId) return;

    const safeCol = Math.max(
      0,
      Math.min((activeMap.cols ?? 1) - 1, Number.parseInt(col, 10) || 0)
    );

    const safeRow = Math.max(
      0,
      Math.min((activeMap.rows ?? 1) - 1, Number.parseInt(row, 10) || 0)
    );

    const wx = layout.offsetX + (safeCol + 0.5) * layout.cellW;
    const wy = layout.offsetY + (safeRow + 0.5) * layout.cellH;

    const startCamera = {
      x: cameraRef.current.x ?? 0,
      y: cameraRef.current.y ?? 0,
      zoom: cameraRef.current.zoom ?? 1,
    };

    const targetCamera = {
      x: canvas.width / 2 - wx * startCamera.zoom,
      y: canvas.height / 2 - wy * startCamera.zoom,
      zoom: startCamera.zoom,
    };

    if (cameraTweenRef.current) {
      cancelAnimationFrame(cameraTweenRef.current);
      cameraTweenRef.current = null;
    }

    const startedAt = performance.now();

    const step = (now) => {
      const rawT = Math.min(
        1,
        (now - startedAt) / CAMERA_TWEEN_DURATION_MS
      );

      const t = easeOutCubic(rawT);

      cameraRef.current = {
        x: startCamera.x + (targetCamera.x - startCamera.x) * t,
        y: startCamera.y + (targetCamera.y - startCamera.y) * t,
        zoom: startCamera.zoom,
      };

      currentMapIdRef.current = mapId;

      if (rawT < 1) {
        cameraTweenRef.current = requestAnimationFrame(step);
        return;
      }

      cameraTweenRef.current = null;
      cameraRef.current = targetCamera;

      if (persist && campaignId) {
        setCamera(campaignId, mapId, targetCamera);
      }
    };

    cameraTweenRef.current = requestAnimationFrame(step);
  }, [campaignId, getLayout, setCamera]);

  const centerCameraOnToken = useCallback((token, persist = false) => {
    if (!token) return;

    const { activeMap } = useMapStore.getState();

    if (!activeMap) return;

    const tokenMapId = token.mapId ?? activeMap._id ?? activeMap.id;
    const activeMapIdNow = activeMap._id ?? activeMap.id;

    if (
      tokenMapId &&
      activeMapIdNow &&
      !sameId(tokenMapId, activeMapIdNow)
    ) {
      return;
    }

    animateCameraToCell(
      activeMap,
      token.col ?? 0,
      token.row ?? 0,
      persist
    );
  }, [animateCameraToCell]);

  const shouldAutoCenterCurrentTurn = useCallback((combatant, token) => {
    if (!combatant || !token) return false;

    if (isGM) return true;

    if (!userOwnsToken(user, token)) return false;

    const { tokens } = useMapStore.getState();
    const ownedCount = countOwnedTokensOnMap(user, tokens);

    return ownedCount > 1;
  }, [isGM, user]);

  const autoCenterCurrentTurnToken = useCallback(() => {
    const initiative = useInitiativeStore.getState();

    if (!initiative?.active) {
      lastAutoCenteredTurnRef.current = null;
      return;
    }

    const combatant =
      initiative.combatants?.[initiative.currentIdx] ?? null;

    const tokenId = combatant?.tokenId ?? combatant?.id ?? null;

    if (!tokenId) return;

    const { tokens, activeMap } = useMapStore.getState();
    const token = tokens?.[String(tokenId)] ?? null;

    if (!token || !activeMap) return;

    const mapId = activeMap._id ?? activeMap.id;
    const turnKey = [
      initiative.id ?? 'combat',
      initiative.round ?? 1,
      initiative.currentIdx ?? 0,
      tokenId,
      mapId ?? 'map',
    ].join(':');

    if (lastAutoCenteredTurnRef.current === turnKey) return;

    if (!shouldAutoCenterCurrentTurn(combatant, token)) return;

    lastAutoCenteredTurnRef.current = turnKey;

    requestAnimationFrame(() => {
      centerCameraOnToken(token, false);
    });
  }, [
    centerCameraOnToken,
    shouldAutoCenterCurrentTurn,
  ]);

  const centerCurrentTurnTokenManually = useCallback(() => {
    const initiative = useInitiativeStore.getState();

    if (!initiative?.active) return;

    const combatant =
      initiative.combatants?.[initiative.currentIdx] ?? null;

    const tokenId = combatant?.tokenId ?? combatant?.id ?? null;

    if (!tokenId) return;

    const { tokens } = useMapStore.getState();
    const token = tokens?.[String(tokenId)] ?? null;

    if (!token) return;

    if (!shouldAutoCenterCurrentTurn(combatant, token)) return;

    centerCameraOnToken(token, false);
  }, [
    centerCameraOnToken,
    shouldAutoCenterCurrentTurn,
  ]);

  const saveCameraNow = useCallback((mapIdArg = null) => {
    const mapId = mapIdArg ?? currentMapIdRef.current;
    if (!campaignId || !mapId) return;

    const cam = cameraRef.current;

    setCamera(campaignId, mapId, {
      x:    cam.x,
      y:    cam.y,
      zoom: cam.zoom,
    });
  }, [campaignId, setCamera]);

  const saveCameraDebounced = useCallback(() => {
    if (wheelSaveTimerRef.current) {
      clearTimeout(wheelSaveTimerRef.current);
    }

    wheelSaveTimerRef.current = setTimeout(() => {
      saveCameraNow();
    }, 300);
  }, [saveCameraNow]);

  const loadCameraForMap = useCallback((activeMap) => {
    if (!activeMap || !campaignId) return;

    const mapId = activeMap._id ?? activeMap.id;
    if (!mapId) return;

    currentMapIdRef.current = mapId;

    if (hasCamera(campaignId, mapId)) {
      const savedCamera = getCamera(campaignId, mapId);

      cameraRef.current = {
        x:    savedCamera.x ?? 0,
        y:    savedCamera.y ?? 0,
        zoom: savedCamera.zoom ?? 1,
      };

      return;
    }

    cameraRef.current = createCamera();

    requestAnimationFrame(() => {
      centerCamera(activeMap, true);
    });
  }, [campaignId, centerCamera, getCamera, hasCamera]);


  useEffect(() => {
    const canvas    = canvasRef.current;
    const container = canvas?.parentElement;
    if (!canvas || !container) return;

    const resize = () => {
      canvas.width  = container.clientWidth;
      canvas.height = container.clientHeight;
    };

    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    startLoop();

    return () => {
      ro.disconnect();
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [startLoop]);

  useEffect(() => {
    const { activeMap } = useMapStore.getState();
    loadCameraForMap(activeMap);
  }, [activeMapId, loadCameraForMap]);

  useEffect(() => {
    autoCenterCurrentTurnToken();

    const unsubscribe = useInitiativeStore.subscribe(() => {
      autoCenterCurrentTurnToken();
    });

    return unsubscribe;
  }, [activeMapId, autoCenterCurrentTurnToken]);

  useEffect(() => {
    if (!centerCurrentTurnRequestId) return;

    centerCurrentTurnTokenManually();
  }, [
    centerCurrentTurnRequestId,
    centerCurrentTurnTokenManually,
  ]);

  useEffect(() => {
    if (!centerMapCellRequest?.id) return;

    const { activeMap } = useMapStore.getState();
    if (!activeMap) return;

    centerCameraOnCell(
      activeMap,
      centerMapCellRequest.col,
      centerMapCellRequest.row,
      false
    );
  }, [
    centerMapCellRequest?.id,
    centerMapCellRequest?.col,
    centerMapCellRequest?.row,
    centerCameraOnCell,
  ]);

  useEffect(() => {
    if (!spawnAreaSelection?.active) return;

    const { activeMap } = useMapStore.getState();
    if (!activeMap) return;

    const mapId = activeMap._id ?? activeMap.id;
    if (String(mapId ?? '') !== String(spawnAreaSelection.mapId ?? '')) return;

    const fallback = {
      col: Math.max(0, Math.floor((activeMap.cols ?? 1) / 2)),
      row: Math.max(0, Math.floor((activeMap.rows ?? 1) / 2)),
    };

    const spawn = spawnAreaSelection.spawn ?? {
      col: activeMap.spawnCol ?? activeMap.spawn?.col ?? activeMap.settings?.spawn?.col ?? fallback.col,
      row: activeMap.spawnRow ?? activeMap.spawn?.row ?? activeMap.settings?.spawn?.row ?? fallback.row,
    };

    requestAnimationFrame(() => {
      centerCameraOnCell(activeMap, spawn.col, spawn.row, true);
    });
  }, [activeMapId, spawnAreaSelection, centerCameraOnCell]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const preventCanvasContextMenu = (event) => {
      event.preventDefault();

      if (rightPanRef.current?.dragged) {
        rightPanRef.current = null;
      }
    };

    canvas.addEventListener('contextmenu', preventCanvasContextMenu);

    return () => {
      canvas.removeEventListener('contextmenu', preventCanvasContextMenu);
    };
  }, []);

  // ── Wheel (non-passive) ───────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const handleWheel = (e) => {
      if (cameraTweenRef.current) {
        cancelAnimationFrame(cameraTweenRef.current);
        cameraTweenRef.current = null;
      }

      e.preventDefault();
      const rect   = canvas.getBoundingClientRect();
      const mx     = e.clientX - rect.left;
      const my     = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const cam    = cameraRef.current;
      cam.x    = mx - (mx - cam.x) * factor;
      cam.y    = my - (my - cam.y) * factor;
      cam.zoom = Math.max(0.2, Math.min(4, cam.zoom * factor));
      saveCameraDebounced();
    };
    canvas.addEventListener('wheel', handleWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', handleWheel);
  }, [saveCameraDebounced]);

  useEffect(() => {
    return () => {
      if (wheelSaveTimerRef.current) {
        clearTimeout(wheelSaveTimerRef.current);
      }

      if (cameraTweenRef.current) {
        cancelAnimationFrame(cameraTweenRef.current);
        cameraTweenRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape') return;

      if (tokenBoxSelectRef.current) {
        tokenBoxSelectRef.current = null;
        useUiStore.getState().clearBoxSelect();
      }

      useMapStore.getState().clearTokenSelection?.();
    };

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // ── Teclado — movimiento con colisión ─────────────────────────
  useCanvasKeyboard({
    enabled: true,
    campaignId,
    isGM,
    user,
    getLayout,
  });

  // ── Helpers de posición ───────────────────────────────────────
  const getCanvasPos = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { mx: e.clientX - rect.left, my: e.clientY - rect.top };
  };

  const screenToWorld = (mx, my) => {
    const cam = cameraRef.current;
    return { wx: (mx - cam.x) / cam.zoom, wy: (my - cam.y) / cam.zoom };
  };

  const screenToCell = (mx, my) => {
    const { wx, wy } = screenToWorld(mx, my);
    const layout = getLayout();
    if (!layout) return { col: 0, row: 0 };
    return {
      col: Math.floor((wx - layout.offsetX) / layout.cellW),
      row: Math.floor((wy - layout.offsetY) / layout.cellH),
    };
  };

  const getTokenAt = (col, row) => {
    const { tokens } = useMapStore.getState();
    return Object.values(tokens).find(t => {
      const size = parseInt(t.sizeInCells) || 1;
      return col >= t.col && col < t.col + size &&
             row >= t.row && row < t.row + size;
    }) ?? null;
  };

  const getTokenIdsInWorldRect = (rect) => {
    const layout = getLayout();
    if (!layout || !rect) return [];

    const minX = Math.min(rect.x0, rect.x1);
    const maxX = Math.max(rect.x0, rect.x1);
    const minY = Math.min(rect.y0, rect.y1);
    const maxY = Math.max(rect.y0, rect.y1);

    const { tokens } = useMapStore.getState();

    return Object.values(tokens ?? {})
      .filter((token) => {
        if (!token?._id || token.col == null || token.row == null) return false;

        const canSelect =
          isGM ||
          token.ownerId === user?._id ||
          token.ownerId === user?.id;

        if (!canSelect) return false;

        const size = Math.max(1, parseInt(token.sizeInCells, 10) || 1);
        const tokenX0 = layout.offsetX + token.col * layout.cellW;
        const tokenY0 = layout.offsetY + token.row * layout.cellH;
        const tokenX1 = tokenX0 + size * layout.cellW;
        const tokenY1 = tokenY0 + size * layout.cellH;

        return (
          tokenX0 < maxX &&
          tokenX1 > minX &&
          tokenY0 < maxY &&
          tokenY1 > minY
        );
      })
      .map(token => String(token._id));
  };

  const isInBounds = (col, row, map) =>
    map && col >= 0 && row >= 0 && col < map.cols && row < map.rows;

  const hitRadius = () => VERTEX_HIT_RADIUS / (cameraRef.current.zoom ?? 1);

  // ── Snap a grilla ─────────────────────────────────────────────
  const snapToGrid = useCallback((wx, wy) => {
    const layout = getLayout();
    if (!layout) return { wx, wy };
    const { offsetX, offsetY, cellW, cellH } = layout;
    return {
      wx: Math.round((wx - offsetX) / cellW) * cellW + offsetX,
      wy: Math.round((wy - offsetY) / cellH) * cellH + offsetY,
    };
  }, [getLayout]);

  // ── Helper: vértice de pared más cercano al cursor ─────────────
  // Retorna { wall, vertexIdx (0|1), wx, wy } o null
  const findVertexAt = (wx, wy, walls, r) => {
    let closest = null;
    let minD    = Infinity;
    for (const wall of walls) {
      for (const vi of [0, 1]) {
        const px = vi === 0 ? wall.x1 : wall.x2;
        const py = vi === 0 ? wall.y1 : wall.y2;
        const d  = Math.hypot(wx - px, wy - py);
        if (d < r && d < minD) { minD = d; closest = { wall, vertexIdx: vi, px, py }; }
      }
    }
    return closest;
  };

  // ── Helper: calcular t de un punto sobre la pared más cercana ──
  // Retorna { wall, t } o null si el punto no está suficientemente cerca
  const findPointOnWall = (wx, wy, walls, maxDist) => {
    let closest = null;
    let minD    = Infinity;
    for (const wall of walls) {
      const { dist, t } = pointToSegment(wx, wy, wall.x1, wall.y1, wall.x2, wall.y2);
      if (dist < maxDist && dist < minD) { minD = dist; closest = { wall, t }; }
    }
    return closest;
  };

  // ── Helper: items dentro de un rect de selección ──────────────
  const itemsInRect = (x0, y0, x1, y1, walls, openings, mode) => {
    const minX = Math.min(x0, x1); const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1); const maxY = Math.max(y0, y1);

    if (mode === 'walls' || mode === 'all') {
      var selWalls = walls.filter(w =>
        Math.min(w.x1,w.x2) >= minX && Math.max(w.x1,w.x2) <= maxX &&
        Math.min(w.y1,w.y2) >= minY && Math.max(w.y1,w.y2) <= maxY
      );
    }
    if (mode === 'openings' || mode === 'all') {
      var selOpenings = openings.filter(o => {
        const wall = walls.find(w => w.id === o.wallId);
        if (!wall) return false;
        const mid = pointOnSegment(wall.x1, wall.y1, wall.x2, wall.y2, (o.t1 + o.t2) / 2);
        return mid.x >= minX && mid.x <= maxX && mid.y >= minY && mid.y <= maxY;
      });
    }
    return { walls: selWalls ?? [], openings: selOpenings ?? [] };
  };

  // ── Helper: salvar snapshot para undo ─────────────────────────
  // Usa el mismo mecanismo que useWallHistory (stack en MapManagerPanel).
  // GameCanvas lo llama antes de cualquier modificación de paredes.
  const saveSnapshot = () => {
    // El hook useWallHistory vive en MapManagerPanel; aquí solo necesitamos
    // disparar el preguardado vía ui.store para que el popover lo detecte.
    useUiStore.getState().triggerWallSnapshot?.();
  };

  // ── Mouse down ────────────────────────────────────────────────
  const onMouseDown = (e) => {
    if (e.button !== 0 && e.button !== 1 && e.button !== 2) return;

    if (cameraTweenRef.current) {
      cancelAnimationFrame(cameraTweenRef.current);
      cameraTweenRef.current = null;
    }
    const { activeTool } = useUiStore.getState();
    const { mx, my }    = getCanvasPos(e);
    const { col, row }  = screenToCell(mx, my);
    const { wx, wy }    = screenToWorld(mx, my);
    const token         = getTokenAt(col, row);

    if (contextMenu) { setContextMenu(null); return; }

    // ── Spawn Area selection ───────────────────────────────────
    // En este modo el GM debe poder navegar el mapa normalmente.
    // El guardado del Spawn Area se hace SOLO con doble click.
    if (activeTool === 'spawnArea:select' && isGM) {
      if (e.button === 0 || e.button === 1) {
        isPanRef.current   = true;
        lastPosRef.current = { x: e.clientX, y: e.clientY };
        useMapStore.getState().clearTokenSelection?.();
        return;
      }
    }

    // ── Compendium placement ───────────────────────────────────
    if (activeTool === 'compendium:place' && isGM) {
      const { activeMap } = useMapStore.getState();
      const {
        placementCreatureId,
        spawn,
      } = useCompendiumStore.getState();

      if (!activeMap?._id || !placementCreatureId) {
        useUiStore.getState().addToast?.('Seleccioná una criatura del Compendium para colocar.', 'error');
        return;
      }

      spawn(campaignId, placementCreatureId, {
        mapId: activeMap._id,
        col,
        row,
        visible: true,
      })
        .then((data) => {
          emitMapSync(campaignId);
          const name = data?.creature?.name ?? 'Criatura';
          useUiStore.getState().addToast?.(`${name} colocado en el mapa`, 'success');
        })
        .catch((err) => {
          useUiStore.getState().addToast?.(
            err.response?.data?.error ?? 'Error al colocar criatura',
            'error'
          );
        });

      return;
    }

    // ── Pan / Box select de tokens ─────────────────────────────
    if (e.button === 1 || e.button === 2) {
      isPanRef.current   = true;
      lastPosRef.current = { x: e.clientX, y: e.clientY };

      if (e.button === 2) {
        rightPanRef.current = {
          startX: e.clientX,
          startY: e.clientY,
          dragged: false,
        };
      }

      return;
    }

    if (e.button === 0 && activeTool === 'select' && !token) {
      tokenBoxSelectRef.current = {
        phase: 'pending',
        add: Boolean(e.shiftKey),
        startClientX: e.clientX,
        startClientY: e.clientY,
        x0: wx,
        y0: wy,
        x1: wx,
        y1: wy,
      };

      return;
    }

    if (e.button !== 0) return;

    // ── Selección múltiple de tokens ───────────────────────────
    if (token && activeTool === 'select' && e.shiftKey) {
      const canSelect = isGM || token.ownerId === user?._id || token.ownerId === user?.id;
      if (!canSelect) return;

      useMapStore.getState().toggleTokenSelection?.(token._id ?? token.id);
      return;
    }

    // ── Drag token ──
    if (token && activeTool === 'select') {
      const canMove = isGM || token.ownerId === user?._id || token.ownerId === user?.id;
      if (!canMove) return;
      startTokenDrag(token);
      return;
    }

    // ── Mover imagen ──
    if (activeTool === 'moveImage') {
      const { activeMap } = useMapStore.getState();
      imgMoveRef.current = {
        startX: wx, startY: wy,
        origOffsetX: activeMap?.imageOffsetX ?? 0,
        origOffsetY: activeMap?.imageOffsetY ?? 0,
      };
      return;
    }

    // ── Calibración grilla ──
    if (activeTool === 'grid') {
      gridCalibRef.current = { startX: wx, startY: wy };
      useUiStore.getState().setGridCalibrationRect({ x: wx, y: wy, w: 0, h: 0 });
      useUiStore.getState().setGridCalibrationResult(null);
      return;
    }

    // ── Fog brush ──
    if (activeTool === 'fog:reveal' || activeTool === 'fog:hide') {
      startFogBrush(col, row, activeTool);
      return;
    }

    // ── wall:draw — iniciar segmento ──
    if (activeTool === 'wall') {
      const snapped = snapToGrid(wx, wy);
      wallDrawRef.current = { x1: snapped.wx, y1: snapped.wy };
      useUiStore.getState().setWallInProgress({
        x1: snapped.wx, y1: snapped.wy,
        x2: snapped.wx, y2: snapped.wy,
      });
      return;
    }

    // ── wall:edit — arrastrar vértice con pivote en el otro extremo ──
    // region:polygon — cerrar polígono con doble click
    if (activeTool === 'region:polygon' && isGM) {
      const pts = regionPolyRef.current ?? [];
      regionPolyRef.current = [];
      if (pts.length < 3) return;
      const region = {
        _id:        `region_${Date.now()}`,
        campaignId,
        mapId:      useMapStore.getState().activeMap?._id,
        name:       'Nueva región',
        shape:      'polygon',
        polygon:    pts,
        color:      '#7c3aed',
        opacity:    0.25,
        visible:    true,
        gmOnly:     false,
        triggers:   [],
        active:     true,
      };
      useRegionStore.getState().addRegion(region);
      emitRegionAdd(campaignId, region);
      useRegionStore.getState().setSelectedRegionId(region._id);
      return;
    }

    if (activeTool === 'wall:edit' && isGM) {
      const { activeMap } = useMapStore.getState();
      if (!activeMap?.walls?.length) return;
      const r   = hitRadius();
      const hit = findVertexAt(wx, wy, activeMap.walls, r);
      if (hit) {
        saveSnapshot();
        const pivot = hit.vertexIdx === 0
          ? { x: hit.wall.x2, y: hit.wall.y2 }
          : { x: hit.wall.x1, y: hit.wall.y1 };
        wallEditRef.current = {
          wallId:    hit.wall.id,
          vertexIdx: hit.vertexIdx,
          pivotX:    pivot.x,
          pivotY:    pivot.y,
        };
      }
      return;
    }

    // ── wall:select — iniciar box selection ──
    if (activeTool === 'wall:select' && isGM) {
      boxSelectRef.current = { phase: 'selecting', x0: wx, y0: wy, x1: wx, y1: wy,
                               selectedWalls: [], selectedOpenings: [], mode: 'walls' };
      useUiStore.getState().setBoxSelect({ x0: wx, y0: wy, x1: wx, y1: wy });
      return;
    }

    // ── wall:delete — iniciar box delete ──
    if (activeTool === 'wall:delete' && isGM) {
      boxDeleteRef.current = { x0: wx, y0: wy, x1: wx, y1: wy, mode: 'all' };
      useUiStore.getState().setBoxSelect({ x0: wx, y0: wy, x1: wx, y1: wy });
      return;
    }

    // ── opening:door / opening:window — colocar por dos clics ──
    if ((activeTool === 'opening:door' || activeTool === 'opening:window') && isGM) {
      const { activeMap } = useMapStore.getState();
      if (!activeMap?.walls?.length) return;

      const maxDist = hitRadius() * 2;
      const hit     = findPointOnWall(wx, wy, activeMap.walls, maxDist);
      if (!hit) return;

      if (!openingRef.current) {
        // Primer clic: marcar t1
        openingRef.current = {
          type:   activeTool === 'opening:door' ? 'door' : 'window',
          wallId: hit.wall.id,
          t1:     hit.t,
        };
        useUiStore.getState().setOpeningInProgress({
          wallId: hit.wall.id, t1: hit.t, t2: hit.t,
          type:   openingRef.current.type,
        });
      } else {
        // Segundo clic: confirmar t2 si es en la misma pared
        if (hit.wall.id !== openingRef.current.wallId) {
          // Pared diferente: resetear y empezar desde aquí
          openingRef.current = { type: openingRef.current.type, wallId: hit.wall.id, t1: hit.t };
          useUiStore.getState().setOpeningInProgress({
            wallId: hit.wall.id, t1: hit.t, t2: hit.t, type: openingRef.current.type,
          });
          return;
        }
        const t1  = openingRef.current.t1;
        const t2  = hit.t;
        const tMin = Math.min(t1, t2);
        const tMax = Math.max(t1, t2);
        if (tMax - tMin < 0.01) { openingRef.current = null; useUiStore.getState().clearOpeningInProgress(); return; }

        saveSnapshot();
        const opening = {
          id:     `op_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          wallId: openingRef.current.wallId,
          t1:     tMin,
          t2:     tMax,
          type:   openingRef.current.type,
          open:   false,
          locked: false,
          blocksVision:   null,
          blocksMovement: null,
        };

        const { activeMap } = useMapStore.getState();
        if (activeMap) {
          useMapStore.getState().setActiveMap({
            ...activeMap,
            openings: [...(activeMap.openings ?? []), opening],
          });
          emitOpeningAdd(campaignId, opening);
        }
        openingRef.current = null;
        useUiStore.getState().clearOpeningInProgress();
      }
      return;
    }

    // ── opening:select — box selection de aperturas ──
    if (activeTool === 'opening:select' && isGM) {
      boxSelectRef.current = { phase: 'selecting', x0: wx, y0: wy, x1: wx, y1: wy,
                               selectedWalls: [], selectedOpenings: [], mode: 'openings' };
      useUiStore.getState().setBoxSelect({ x0: wx, y0: wy, x1: wx, y1: wy });
      return;
    }

    // ── opening:delete — box delete de aperturas ──
    if (activeTool === 'opening:delete' && isGM) {
      boxDeleteRef.current = { x0: wx, y0: wy, x1: wx, y1: wy, mode: 'openings' };
      useUiStore.getState().setBoxSelect({ x0: wx, y0: wy, x1: wx, y1: wy });
      return;
    }

    // ── region:rect — iniciar dibujo de rectángulo ──
    if (activeTool === 'region:rect' && isGM) {
      regionDrawRef.current = { x0: wx, y0: wy, x1: wx, y1: wy };
      return;
    }

    // ── region:polygon — agregar vértice ──
    if (activeTool === 'region:polygon' && isGM) {
      regionPolyRef.current = [...(regionPolyRef.current ?? []), { x: wx, y: wy }];
      return;
    }

    // ── region:select — seleccionar región ──
    if (activeTool === 'region:select' && isGM) {
      const { regions, setSelectedRegionId } = useRegionStore.getState();
      const hit = findRegionAt({ x: wx, y: wy }, regions);
      setSelectedRegionId(hit ? (hit._id ?? hit.id) : null);
      return;
    }

    // ── region:delete — eliminar región ──
    if (activeTool === 'region:delete' && isGM) {
      const { regions, removeRegion } = useRegionStore.getState();
      const hit = findRegionAt({ x: wx, y: wy }, regions);
      if (hit) {
        const rid = hit._id ?? hit.id;
        removeRegion(rid);
        emitRegionDelete(campaignId, rid);
      }
      return;
    }

    // ── light:place — colocar nueva luz en el mapa ──
    if (activeTool === 'light:place' && isGM) {
      const { activeMap } = useMapStore.getState();
      if (!activeMap) return;
      const luz = defaultLight(wx, wy, 'point');
      const newLights = [...(activeMap.lights ?? []), luz];
      useMapStore.getState().setActiveMap({ ...activeMap, lights: newLights });
      import('@/socket/emitters').then(({ emitLightAdd }) => emitLightAdd(campaignId, luz));
      // Seleccionar la nueva luz
      useUiStore.getState().setSelectedLightId(luz.id);
      return;
    }

    // ── light:select / light:delete — hit-test en luces ──
    if ((activeTool === 'light:select' || activeTool === 'light:delete') && isGM) {
      const { activeMap } = useMapStore.getState();
      const lights = activeMap?.lights ?? [];
      if (!lights.length) return;
      const zoom = cameraRef.current.zoom ?? 1;
      const hit  = findLightAt(wx, wy, lights, zoom);
      if (!hit) return;

      if (activeTool === 'light:delete') {
        const newLights = lights.filter(l => l.id !== hit.light.id);
        useMapStore.getState().setActiveMap({ ...activeMap, lights: newLights });
        import('@/socket/emitters').then(({ emitLightDelete }) =>
          emitLightDelete(campaignId, hit.light.id));
        if (useUiStore.getState().selectedLightId === hit.light.id)
          useUiStore.getState().setSelectedLightId(null);
        return;
      }

      // light:select — iniciar drag
      useUiStore.getState().setSelectedLightId(hit.light.id);
      lightDragRef.current = {
        lightId:     hit.light.id,
        zone:        hit.zone,
        startX:      wx,
        startY:      wy,
        origX:       hit.light.x,
        origY:       hit.light.y,
        origRadius:  hit.light.radius ?? 60,
      };
      return;
    }

    // ── Ping / Measure ──
    if (activeTool === 'ping') { emitPing(campaignId, col, row); return; }
    if (activeTool === 'measure' || activeTool?.startsWith('measure:')) {
      const measureType = activeTool.startsWith('measure:')
        ? activeTool.split(':')[1]
        : 'line';
      if (!measureRef.current) {
        // Guardar posición mundo (px) para medición precisa
        measureRef.current = { wx, wy, type: measureType };
        useUiStore.getState().setMeasureStart({ col, row, wx, wy, type: measureType });
        useUiStore.getState().setMeasureCurrent({ col, row, wx, wy });
      } else {
        useUiStore.getState().clearMeasure();
        measureRef.current = null;
      }
      return;
    }
  };

  // ── Mouse move ────────────────────────────────────────────────
  const onMouseMove = (e) => {
    if (rightPanRef.current) {
      const dx = e.clientX - rightPanRef.current.startX;
      const dy = e.clientY - rightPanRef.current.startY;

      if (Math.hypot(dx, dy) >= RIGHT_PAN_CLICK_THRESHOLD) {
        rightPanRef.current.dragged = true;
      }
    }

    const { mx, my } = getCanvasPos(e);
    const { wx, wy } = screenToWorld(mx, my);
    // ── Token box select ───────────────────────────────────────
    if (tokenBoxSelectRef.current) {
      const box = tokenBoxSelectRef.current;
      const dx = e.clientX - box.startClientX;
      const dy = e.clientY - box.startClientY;
      const movedEnough = Math.hypot(dx, dy) >= TOKEN_BOX_SELECT_THRESHOLD;

      if (box.phase === 'pending' && movedEnough) {
        box.phase = 'selecting';
      }

      if (box.phase === 'selecting') {
        box.x1 = wx;
        box.y1 = wy;

        useUiStore.getState().setBoxSelect({
          x0: box.x0,
          y0: box.y0,
          x1: box.x1,
          y1: box.y1,
          mode: 'tokens',
        });

        return;
      }
    }


    // Pan
    if (isPanRef.current) {
      const dx = e.clientX - lastPosRef.current.x;
      const dy = e.clientY - lastPosRef.current.y;
      cameraRef.current.x += dx;
      cameraRef.current.y += dy;
      lastPosRef.current = { x: e.clientX, y: e.clientY };
      return;
    }

    // Token drag con preview de colisión
    if (updateTokenDrag(wx, wy)) {
      return;
    }

    // Mover imagen
    if (imgMoveRef.current) {
      const { startX, startY, origOffsetX, origOffsetY } = imgMoveRef.current;
      const { activeMap } = useMapStore.getState();
      if (activeMap) {
        useMapStore.getState().setActiveMap({
          ...activeMap,
          imageOffsetX: origOffsetX + (wx - startX),
          imageOffsetY: origOffsetY + (wy - startY),
        });
      }
      return;
    }

    // Measure preview
    if (measureRef.current) {
      const { col, row } = screenToCell(mx, my);
      useUiStore.getState().setMeasureCurrent({ col, row, wx, wy });
    }

    // Grid calibration
    if (gridCalibRef.current) {
      const { startX, startY } = gridCalibRef.current;
      const { gridMethod } = useUiStore.getState();
      let dw = wx - startX; let dh = wy - startY;
      if (gridMethod === 'fixed') {
        const side = Math.max(Math.abs(dw), Math.abs(dh));
        dw = dw < 0 ? -side : side; dh = dh < 0 ? -side : side;
      }
      useUiStore.getState().setGridCalibrationRect({
        x: dw < 0 ? startX + dw : startX, y: dh < 0 ? startY + dh : startY,
        w: Math.abs(dw), h: Math.abs(dh),
      });
    }

    // Fog brush
    {
      const { col, row } = screenToCell(mx, my);
      updateFogBrush(col, row);
    }

    // wall:draw preview
    if (wallDrawRef.current) {
      const snapped = snapToGrid(wx, wy);
      useUiStore.getState().setWallInProgress({
        x1: wallDrawRef.current.x1, y1: wallDrawRef.current.y1,
        x2: snapped.wx, y2: snapped.wy,
      });
    }

    // wall:edit — mover vértice, pared sigue al cursor con snap
    if (wallEditRef.current) {
      const { wallId, vertexIdx } = wallEditRef.current;
      const { activeMap } = useMapStore.getState();
      if (!activeMap) return;
      const snapped = snapToGrid(wx, wy);
      const newWalls = (activeMap.walls ?? []).map(w => {
        if (w.id !== wallId) return w;
        if (vertexIdx === 0) return { ...w, x1: snapped.wx, y1: snapped.wy };
        return { ...w, x2: snapped.wx, y2: snapped.wy };
      });
      useMapStore.getState().setActiveMap({ ...activeMap, walls: newWalls });
    }

    // region:rect — actualizar esquina mientras arrastrás
    if (regionDrawRef.current && activeTool === 'region:rect' && isGM) {
      regionDrawRef.current = { ...regionDrawRef.current, x1: wx, y1: wy };
      return;
    }

    // light:select — arrastrar centro o radio
    if (lightDragRef.current && activeTool === 'light:select' && isGM) {
      const { lightId, zone, startX, startY, origX, origY, origRadius } = lightDragRef.current;
      const { activeMap } = useMapStore.getState();
      if (!activeMap) return;
      const dx = wx - startX;
      const dy = wy - startY;
      let changes;
      if (zone === 'center') {
        changes = { x: origX + dx, y: origY + dy };
      } else {
        const newRadius = Math.max(10, origRadius + dx);
        changes = { radius: Math.round(newRadius) };
      }
      const newLights = (activeMap.lights ?? []).map(l =>
        l.id === lightId ? { ...l, ...changes } : l
      );
      useMapStore.getState().setActiveMap({ ...activeMap, lights: newLights });
      return;
    }

    // wall:select / opening:select — actualizar rect
    if (boxSelectRef.current?.phase === 'selecting') {
      boxSelectRef.current.x1 = wx;
      boxSelectRef.current.y1 = wy;
      useUiStore.getState().setBoxSelect({
        x0: boxSelectRef.current.x0, y0: boxSelectRef.current.y0, x1: wx, y1: wy,
      });
    }

    // wall:select / opening:select — mover selección
    if (boxSelectRef.current?.phase === 'moving') {
      const { moveStartX, moveStartY, origItems } = boxSelectRef.current;
      const dx = wx - moveStartX;
      const dy = wy - moveStartY;
      const { activeMap } = useMapStore.getState();
      if (!activeMap) return;

      const selectedWallIds    = new Set(origItems.walls.map(w => w.id));

      const newWalls = (activeMap.walls ?? []).map(w => {
        if (!selectedWallIds.has(w.id)) return w;
        const orig = origItems.walls.find(ow => ow.id === w.id);
        return { ...w, x1: orig.x1 + dx, y1: orig.y1 + dy, x2: orig.x2 + dx, y2: orig.y2 + dy };
      });

      // Las aperturas se mueven con sus paredes (t1/t2 permanece igual)
      useMapStore.getState().setActiveMap({ ...activeMap, walls: newWalls });
    }

    // wall:delete / opening:delete — actualizar rect
    if (boxDeleteRef.current) {
      boxDeleteRef.current.x1 = wx;
      boxDeleteRef.current.y1 = wy;
      useUiStore.getState().setBoxSelect({
        x0: boxDeleteRef.current.x0, y0: boxDeleteRef.current.y0, x1: wx, y1: wy,
      });
    }

    // opening:door/window preview — actualizar t2 si hay primer clic
    if (openingRef.current) {
      const { activeMap } = useMapStore.getState();
      if (!activeMap) return;
      const wall = (activeMap.walls ?? []).find(w => w.id === openingRef.current.wallId);
      if (!wall) return;
      const maxDist = hitRadius() * 3;
      const hit = findPointOnWall(wx, wy, [wall], maxDist);
      if (hit) {
        useUiStore.getState().setOpeningInProgress({
          wallId: openingRef.current.wallId,
          t1: openingRef.current.t1,
          t2: hit.t,
          type: openingRef.current.type,
        });
      }
    }
  };

// ── Mouse up ──────────────────────────────────────────────────
const onMouseUp = () => {
    if (rightPanRef.current?.dragged) {
      window.setTimeout(() => {
        rightPanRef.current = null;
      }, 0);
    }


    // ── Finalizar box select de tokens ─────────────────────────
    if (tokenBoxSelectRef.current) {
      const box = tokenBoxSelectRef.current;
      tokenBoxSelectRef.current = null;
      useUiStore.getState().clearBoxSelect();

      if (box.phase === 'selecting') {
        const ids = getTokenIdsInWorldRect(box);

        if (box.add) {
          useMapStore.getState().addManyTokensToSelection?.(ids);
        } else {
          useMapStore.getState().selectManyTokens?.(ids);
        }
      } else if (!box.add) {
        useMapStore.getState().clearTokenSelection?.();
      }

      return;
    }

  const wasPanning = isPanRef.current;

  // Token drag — emitir posición final
  endTokenDrag();

  isPanRef.current = false;
  clearFogBrush();

  // Guardar cámara SOLO al terminar pan
  if (wasPanning) {
    saveCameraNow();
  }

  // Guardar offset imagen
  if (imgMoveRef.current) {
    const { activeMap } = useMapStore.getState();
    if (activeMap) {
      mapApi.update(activeMap.campaignId ?? campaignId, activeMap._id, {
        imageOffsetX: activeMap.imageOffsetX ?? 0,
        imageOffsetY: activeMap.imageOffsetY ?? 0,
      }).catch(err => console.error('[GameCanvas] Error guardando offset imagen:', err));
    }
    imgMoveRef.current = null;
  }

  // Finalizar calibración
  if (gridCalibRef.current) {
    const calib      = useUiStore.getState().gridCalibration;
    const rect       = calib?.rect;
    const gridMethod = useUiStore.getState().gridMethod;

    if (rect && rect.w > 4 && rect.h > 4) {
      const { activeMap } = useMapStore.getState();
      const bgUrl   = activeMap?.imageUrl ?? null;
      const bgEntry = bgUrl ? (IMAGE_CACHE[bgUrl] ?? null) : null;
      const base    = getMapLayout(activeMap, bgEntry);

      let cols, rows, cellW, cellH;

      if (gridMethod === 'fixed') {
        cellW = rect.w;
        cellH = rect.w;
        cols  = Math.max(1, Math.round(base.imgW / cellW));
        rows  = Math.max(1, Math.round(base.imgH / cellH));
      } else {
        cellW = rect.w;
        cellH = rect.h;
        cols  = Math.max(1, Math.round(base.imgW / cellW));
        rows  = Math.max(1, Math.round(base.imgH / cellH));
      }

      useUiStore.getState().setGridCalibrationResult({
        cols,
        rows,
        cellW: Math.round(cellW),
        cellH: Math.round(cellH),
      });

      useUiStore.getState().setPreviewGrid(cols, rows);
    }

    gridCalibRef.current = null;
  }

  // wall:draw — confirmar pared
  if (wallDrawRef.current) {
    const progress = useUiStore.getState().wallInProgress;
    useUiStore.getState().clearWallInProgress();

    if (progress) {
      const len = Math.hypot(
        progress.x2 - progress.x1,
        progress.y2 - progress.y1
      );

      if (len > 5) {
        saveSnapshot();

        const wall = {
          id: `wall_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          x1: progress.x1,
          y1: progress.y1,
          x2: progress.x2,
          y2: progress.y2,
          blocksVision: true,
          blocksMovement: true,
        };

        const { activeMap } = useMapStore.getState();

        if (activeMap) {
          useMapStore.getState().setActiveMap({
            ...activeMap,
            walls: [...(activeMap.walls ?? []), wall],
          });

          emitWallAdd(campaignId, wall);
          invalidateLightCache();
        }
      }
    }

    wallDrawRef.current = null;
  }

  // wall:edit — confirmar nueva posición de vértice y emitir
  if (wallEditRef.current) {
    const { wallId } = wallEditRef.current;
    const { activeMap } = useMapStore.getState();

    if (activeMap) {
      const wall = activeMap.walls?.find(w => w.id === wallId);

      if (wall) {
        emitWallAdd(campaignId, wall);
        invalidateLightCache();
      }
    }

    wallEditRef.current = null;
  }

  // region:rect — confirmar y guardar región
  if (regionDrawRef.current && activeTool === 'region:rect' && isGM) {
    const { x0, y0, x1, y1 } = regionDrawRef.current;
    regionDrawRef.current = null;

    const w = Math.abs(x1 - x0);
    const h = Math.abs(y1 - y0);

    if (w < 10 || h < 10) return;

    const region = {
      _id:        `region_${Date.now()}`,
      campaignId,
      mapId:      useMapStore.getState().activeMap?._id,
      name:       'Nueva región',
      shape:      'rect',
      rect:       { x: Math.min(x0, x1), y: Math.min(y0, y1), w, h },
      color:      '#7c3aed',
      opacity:    0.25,
      visible:    true,
      gmOnly:     false,
      triggers:   [],
      active:     true,
    };

    useRegionStore.getState().addRegion(region);
    emitRegionAdd(campaignId, region);
    useRegionStore.getState().setSelectedRegionId(region._id);
    return;
  }

  // light:select — confirmar drag y persistir
  if (lightDragRef.current && activeTool === 'light:select' && isGM) {
    const { lightId, zone } = lightDragRef.current;
    lightDragRef.current = null;

    const { activeMap } = useMapStore.getState();
    const light = (activeMap?.lights ?? []).find(l => l.id === lightId);

    if (!light) return;

    const changes = zone === 'center'
      ? { x: light.x, y: light.y }
      : { radius: light.radius };

    import('@/socket/emitters').then(({ emitLightUpdate }) =>
      emitLightUpdate(campaignId, lightId, changes)
    );

    return;
  }

  // wall:select / opening:select — confirmar selección o finalizar move
  if (boxSelectRef.current) {
    const bs = boxSelectRef.current;

    if (bs.phase === 'selecting') {
      const { activeMap } = useMapStore.getState();

      if (activeMap) {
        const selected = itemsInRect(
          bs.x0,
          bs.y0,
          bs.x1,
          bs.y1,
          activeMap.walls ?? [],
          activeMap.openings ?? [],
          bs.mode
        );

        if (selected.walls.length > 0 || selected.openings.length > 0) {
          boxSelectRef.current = {
            ...bs,
            phase: 'moving',
            selectedWalls: selected.walls.map(w => w.id),
            selectedOpenings: selected.openings.map(o => o.id),
            moveStartX: bs.x1,
            moveStartY: bs.y1,
            origItems: {
              walls: selected.walls.map(w => ({ ...w })),
              openings: selected.openings.map(o => ({ ...o })),
            },
          };
        } else {
          boxSelectRef.current = null;
        }
      }
    } else if (bs.phase === 'moving') {
      const { activeMap } = useMapStore.getState();

      if (activeMap) {
        const selectedIds = new Set(bs.selectedWalls ?? []);
        const movedWalls = (activeMap.walls ?? []).filter(w => selectedIds.has(w.id));

        movedWalls.forEach(w => emitWallAdd(campaignId, w));

        if (movedWalls.length > 0) {
          invalidateLightCache();
        }
      }

      boxSelectRef.current = null;
    }

    useUiStore.getState().clearBoxSelect?.();
  }

  // wall:delete / opening:delete — borrar items en rect
  if (boxDeleteRef.current) {
    const bd = boxDeleteRef.current;
    const { activeMap } = useMapStore.getState();

    if (activeMap) {
      saveSnapshot();

      const inRect = itemsInRect(
        bd.x0,
        bd.y0,
        bd.x1,
        bd.y1,
        activeMap.walls ?? [],
        activeMap.openings ?? [],
        bd.mode
      );

      const delWallIds = new Set(inRect.walls.map(w => w.id));
      const delOpeningIds = new Set(inRect.openings.map(o => o.id));

      if (bd.mode === 'all') {
        delWallIds.forEach(id => {
          (activeMap.openings ?? [])
            .filter(o => o.wallId === id)
            .forEach(o => delOpeningIds.add(o.id));
        });
      }

      const newWalls = (activeMap.walls ?? [])
        .filter(w => !delWallIds.has(w.id));

      const newOpenings = (activeMap.openings ?? [])
        .filter(o => !delOpeningIds.has(o.id));

      useMapStore.getState().setActiveMap({
        ...activeMap,
        walls: newWalls,
        openings: newOpenings,
      });

      delWallIds.forEach(id => emitWallDelete(campaignId, id));
      delOpeningIds.forEach(id => emitOpeningDelete(campaignId, id));

      if (delWallIds.size > 0) {
        invalidateLightCache();
      }
    }

    boxDeleteRef.current = null;
    useUiStore.getState().clearBoxSelect?.();
  }
};

  // ── Clic derecho ──────────────────────────────────────────────
  const onContextMenu = (e) => {
    if (rightPanRef.current?.dragged) {
      e.preventDefault();
      rightPanRef.current = null;
      return;
    }

    e.preventDefault();
    const { activeTool } = useUiStore.getState();
    const { mx, my }    = getCanvasPos(e);
    const { col, row }  = screenToCell(mx, my);
    const { wx, wy }    = screenToWorld(mx, my);
    const token         = getTokenAt(col, row);

    // wall:draw — borrar pared bajo cursor
    if (activeTool === 'wall' && isGM) {
      const { activeMap } = useMapStore.getState();
      if (!activeMap?.walls?.length) return;
      const hit = findWallAt(wx, wy, activeMap.walls, hitRadius());
      if (hit) {
        saveSnapshot();
        useMapStore.getState().setActiveMap({
          ...activeMap,
          walls:    activeMap.walls.filter(w => w.id !== hit.id),
          openings: (activeMap.openings ?? []).filter(o => o.wallId !== hit.id),
        });
        emitWallDelete(campaignId, hit.id);
        invalidateLightCache();
      }
      return;
    }

    // opening:door / opening:window — cancelar segundo clic
    if ((activeTool === 'opening:door' || activeTool === 'opening:window') && isGM) {
      openingRef.current = null;
      useUiStore.getState().clearOpeningInProgress?.();
      return;
    }

    // Token context menu
    if (token) { setContextMenu({ token, x: e.clientX, y: e.clientY }); return; }

    // Crear token (solo GM, celda vacía)
    // Requiere CTRL + click derecho para no entrar en conflicto con pan.
    if (!e.ctrlKey) return;
    if (!isGM) return;

    const { activeMap } = useMapStore.getState();
    if (!activeMap || !isInBounds(col, row, activeMap)) return;

    const mapId = activeMap._id ?? activeMap.id;
    if (!mapId) return;

    setCreateModal({ col, row, mapId });
  };

  // ── Click — toggle puerta ─────────────────────────────────────

  const onCanvasDoubleClick = async (e) => {
    if (!isGM) return;

    const ui = useUiStore.getState();
    const selection = ui.spawnAreaSelection;

    if (ui.activeTool !== 'spawnArea:select' || !selection?.active) return;

    e.preventDefault();
    e.stopPropagation();

    const { activeMap } = useMapStore.getState();

    if (!activeMap?._id) {
      ui.addToast?.('No hay mapa activo para guardar Spawn Area.', 'error');
      return;
    }

    if (String(activeMap._id) !== String(selection.mapId)) {
      ui.addToast?.('Activá el mapa destino antes de elegir el Spawn Area.', 'error');
      return;
    }

    const { mx, my } = getCanvasPos(e);
    const { col, row } = screenToCell(mx, my);

    if (!isInBounds(col, row, activeMap)) {
      ui.addToast?.('Elegí una celda dentro del mapa.', 'error');
      return;
    }

    try {
      const payload = {
        spawnCol: col,
        spawnRow: row,
        spawn: { col, row },
        settings: {
          ...(activeMap.settings ?? {}),
          spawn: { col, row },
        },
      };

      // Backup inmediato en cliente: evita caer al centro si el panel se abre
      // antes de que el backend/WS refresque el mapa persistido.
      try {
        localStorage.setItem(
          `vtt:spawnArea:${campaignId}:${activeMap._id}`,
          JSON.stringify({ col, row, savedAt: Date.now() })
        );
      } catch { /* localStorage puede no estar disponible */ }

      console.log('[SPAWN AREA SAVE REQUEST]', {
        campaignId,
        mapId: activeMap._id,
        mapName: activeMap.name,
        col,
        row,
      });

      const { data } = await mapApi.update(campaignId, activeMap._id, payload);
      const updatedMap = data.map ?? {
        ...activeMap,
        ...payload,
      };

      useMapStore.getState().setActiveMap({
        ...activeMap,
        ...updatedMap,
        spawnCol: col,
        spawnRow: row,
        settings: {
          ...(activeMap.settings ?? {}),
          ...(updatedMap.settings ?? {}),
          spawn: { col, row },
        },
      });

      console.log('[SPAWN AREA SAVED]', {
        campaignId,
        mapId: activeMap._id,
        mapName: activeMap.name,
        col,
        row,
        responseSpawn: {
          spawnCol: updatedMap?.spawnCol,
          spawnRow: updatedMap?.spawnRow,
          settingsSpawn: updatedMap?.settings?.spawn,
        },
      });

      ui.finishSpawnAreaSelection?.();
      ui.addToast?.(`Spawn Area guardada en ${activeMap.name}: ${col}, ${row}`, 'success');

      emitMapSync(campaignId);
    } catch (err) {
      console.error('[GameCanvas] Error guardando Spawn Area:', err);
      ui.addToast?.(
        err.response?.data?.error ?? 'No se pudo guardar el Spawn Area.',
        'error'
      );
    }
  };

  const onCanvasClick = (e) => {
    if (e.button !== 0) return;
    const { activeTool } = useUiStore.getState();
    if (activeTool !== 'select') return;
    if (dragRef.current) return;

    const { mx, my }    = getCanvasPos(e);
    const { wx, wy }    = screenToWorld(mx, my);
    const { activeMap } = useMapStore.getState();
    if (!activeMap?.openings?.length) return;

    const r       = 14 / (cameraRef.current.zoom ?? 1);
    const opening = findOpeningAt(wx, wy, activeMap.walls ?? [], activeMap.openings, r);
    if (!opening) return;
    if (opening.locked && !isGM) return;

    const updated     = { ...opening, open: !opening.open };
    const newOpenings = activeMap.openings.map(o => o.id === opening.id ? updated : o);
    useMapStore.getState().setActiveMap({ ...activeMap, openings: newOpenings });
    emitOpeningToggle(campaignId, opening.id, updated.open);
  };


  const spawnCompendiumCreatureAtCell = useCallback(async ({
    creatureId,
    encounterId = null,
    col,
    row,
  }) => {
    const { activeMap } = useMapStore.getState();

    if (!activeMap?._id || !creatureId) {
      useUiStore.getState().addToast?.(
        'No hay mapa activo o plantilla válida.',
        'error'
      );
      return false;
    }

    const { spawn } = useCompendiumStore.getState();

    try {
      const data = await spawn(campaignId, creatureId, {
        mapId: activeMap._id,
        col,
        row,
        encounterId: encounterId || null,
        visible: true,
      });

      emitMapSync(campaignId);

      const name = data?.creature?.name ?? 'Criatura';

      useUiStore.getState().addToast?.(
        `${name} creado en el mapa`,
        'success'
      );

      return true;
    } catch (err) {
      useUiStore.getState().addToast?.(
        err.response?.data?.error ?? 'Error al crear token desde Compendium',
        'error'
      );

      return false;
    }
  }, [campaignId]);


  // ── Drag & drop imagen / compendium ─────────────────────────
  const onDragOver  = (e) => {
    e.preventDefault();

    if (!isGM) return;

    const types = [...(e.dataTransfer?.types ?? [])];

    if (types.includes('application/x-vtt-compendium-creature')) {
      e.dataTransfer.dropEffect = 'copy';
      setDropping(true);
      return;
    }

    if (types.includes('Files')) {
      e.dataTransfer.dropEffect = 'copy';
      setDropping(true);
    }
  };
  const onDragLeave = () => setDropping(false);
  const onDrop = async (e) => {
    e.preventDefault();
    setDropping(false);

    if (!isGM) return;

    const compendiumRaw =
      e.dataTransfer?.getData('application/x-vtt-compendium-creature');

    if (compendiumRaw) {
      try {
        const payload = JSON.parse(compendiumRaw);
        const { mx, my } = getCanvasPos(e);
        const { col, row } = screenToCell(mx, my);

        if (payload.type !== 'compendium-template' || !payload.creatureId) {
          useUiStore.getState().addToast?.(
            'La entrada del Compendium no se puede colocar como token.',
            'error'
          );
          return;
        }

        await spawnCompendiumCreatureAtCell({
          creatureId: payload.creatureId,
          encounterId: payload.encounterId ?? null,
          col,
          row,
        });
      } catch (err) {
        console.error('[GameCanvas] Error leyendo drop de compendium:', err);
        useUiStore.getState().addToast?.(
          'No se pudo colocar la plantilla del Compendium.',
          'error'
        );
      }

      return;
    }

    const file = e.dataTransfer?.files?.[0];

    if (!file?.type.startsWith('image/')) {
      setUploadMsg('Solo se admiten imágenes'); setTimeout(() => setUploadMsg(''), 3000); return;
    }
    const { activeMap } = useMapStore.getState();
    if (!activeMap) { setUploadMsg('Primero activá un mapa'); setTimeout(() => setUploadMsg(''), 3000); return; }
    setUploadMsg('Subiendo imagen…');
    try {
      const { data: assetData } = await assetApi.upload(campaignId, file, 'map');
      const imageUrl = assetData.asset?.url ?? assetData.url;
      await mapApi.update(campaignId, activeMap._id, { imageUrl });
      useMapStore.getState().setActiveMap({ ...activeMap, imageUrl });
      const img = new Image();
      img.onload = () => {
        IMAGE_CACHE[imageUrl] = { img, ready: true, w: img.naturalWidth, h: img.naturalHeight };
        centerCamera({ ...activeMap, imageUrl });
      };
      img.src = imageUrl;
      setUploadMsg('✓ Imagen de fondo cargada');
    } catch (err) {
      console.error('[GameCanvas] Error al subir imagen:', err);
      setUploadMsg('Error al subir la imagen');
    } finally {
      setTimeout(() => setUploadMsg(''), 3000);
    }
  };

  const { activeTool } = useUiStore();

  return (
    <div
      className={styles.wrapper}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      <canvas data-vtt-canvas="main"
        ref={canvasRef}
        className={styles.canvas}
        data-tool={activeTool}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onClick={onCanvasClick}
        onDoubleClick={onCanvasDoubleClick}
        onContextMenu={onContextMenu}
      />

      {dropping && isGM && (
        <div className={styles.dropOverlay}>
          <span>📂 Soltar imagen o plantilla del Compendium</span>
        </div>
      )}
      {uploadMsg && <div className={styles.uploadMsg}>{uploadMsg}</div>}

      {spawnAreaSelection?.active && isGM && (
        <div className={styles.uploadMsg}>
          📍 Spawn Area: arrastrá para moverte, rueda para zoom, doble click para guardar
        </div>
      )}

      <TokenInfoPanel campaignId={campaignId} isGM={isGM} />

      {contextMenu && (
        <TokenContextMenu
          token={contextMenu.token}
          x={contextMenu.x}
          y={contextMenu.y}
          campaignId={campaignId}
          isGM={isGM}
          onClose={() => setContextMenu(null)}
        />
      )}

      {createModal && (
        <CreateTokenModal
          isOpen={!!createModal}
          onClose={() => setCreateModal(null)}
          campaignId={campaignId}
          mapId={createModal.mapId}
          col={createModal.col}
          row={createModal.row}
        />
      )}
    </div>
  );
}
