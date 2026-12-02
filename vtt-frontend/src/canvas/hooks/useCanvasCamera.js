// ── src/canvas/hooks/useCanvasCamera.js ──────────────────────
import { useCallback, useEffect, useRef } from 'react';

import { createCamera } from '../camera';
import { useCameraStore } from '@/store/camera.store';

export function useCanvasCamera({
  canvasRef,
  campaignId,
  activeMap,
  getMapLayout,
}) {
  const cameraRef = useRef(createCamera());
  const currentMapIdRef = useRef(null);
  const activeMapRef = useRef(null);
  const wheelSaveTimerRef = useRef(null);

  const getCamera = useCameraStore((s) => s.getCamera);
  const setCamera = useCameraStore((s) => s.setCamera);
  const hasCamera = useCameraStore((s) => s.hasCamera);

  const activeMapId = activeMap?._id ?? activeMap?.id ?? null;

  useEffect(() => {
    activeMapRef.current = activeMap;
  }, [activeMap]);

  const saveCameraNow = useCallback(() => {
    const mapId = currentMapIdRef.current;
    if (!campaignId || !mapId) return;

    const cam = cameraRef.current;

    setCamera(campaignId, mapId, {
      x: cam.x,
      y: cam.y,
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

  const centerCamera = useCallback((mapArg = null, persist = true) => {
    const canvas = canvasRef.current;
    const map = mapArg ?? activeMapRef.current;

    if (!canvas || !map) return;

    const mapId = map._id ?? map.id;
    if (!mapId) return;

    const layout = getMapLayout(map);

    const gridW = layout.cellW * map.cols;
    const gridH = layout.cellH * map.rows;

    const nextCamera = {
      x: (canvas.width - gridW) / 2,
      y: (canvas.height - gridH) / 2,
      zoom: 1,
    };

    cameraRef.current = nextCamera;
    currentMapIdRef.current = mapId;

    if (persist && campaignId) {
      setCamera(campaignId, mapId, nextCamera);
    }
  }, [canvasRef, campaignId, getMapLayout, setCamera]);

  useEffect(() => {
    if (!campaignId || !activeMapId) return;

    currentMapIdRef.current = activeMapId;

    if (hasCamera(campaignId, activeMapId)) {
      const savedCamera = getCamera(campaignId, activeMapId);

      cameraRef.current = {
        x: savedCamera.x ?? 0,
        y: savedCamera.y ?? 0,
        zoom: savedCamera.zoom ?? 1,
      };

      return;
    }

    cameraRef.current = createCamera();

    requestAnimationFrame(() => {
      centerCamera(activeMapRef.current, true);
    });
  }, [
    campaignId,
    activeMapId,
    centerCamera,
    getCamera,
    hasCamera,
  ]);

  const zoomCamera = useCallback((mx, my, factor) => {
    const cam = cameraRef.current;

    cam.x = mx - (mx - cam.x) * factor;
    cam.y = my - (my - cam.y) * factor;
    cam.zoom = Math.max(0.2, Math.min(4, cam.zoom * factor));

    saveCameraDebounced();
  }, [saveCameraDebounced]);

  const panCamera = useCallback((dx, dy) => {
    cameraRef.current.x += dx;
    cameraRef.current.y += dy;
  }, []);

  useEffect(() => {
    return () => {
      if (wheelSaveTimerRef.current) {
        clearTimeout(wheelSaveTimerRef.current);
      }
    };
  }, []);

  return {
    cameraRef,
    centerCamera,
    zoomCamera,
    panCamera,
    saveCameraNow,
    saveCameraDebounced,
  };
}