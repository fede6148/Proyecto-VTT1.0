// ── src/store/camera.store.js ────────────────────────────────

import { create } from 'zustand';

const DEFAULT_CAMERA = {
  x: 0,
  y: 0,
  zoom: 1,
};

const makeKey = (campaignId, mapId) => {
  if (!campaignId || !mapId) return null;
  return `${campaignId}:${mapId}`;
};

export const useCameraStore = create((set, get) => ({

  cameraByKey: {},

  hasCamera: (campaignId, mapId) => {
    const key = makeKey(campaignId, mapId);
    if (!key) return false;

    return !!get().cameraByKey[key];
  },

  getCamera: (campaignId, mapId) => {
    const key = makeKey(campaignId, mapId);

    if (!key) {
      return { ...DEFAULT_CAMERA };
    }

    const camera = get().cameraByKey[key];

    if (!camera) {
      return { ...DEFAULT_CAMERA };
    }

    return {
      x: camera.x ?? 0,
      y: camera.y ?? 0,
      zoom: camera.zoom ?? 1,
    };
  },

  setCamera: (campaignId, mapId, camera) => {
    const key = makeKey(campaignId, mapId);

    if (!key) return;

    set((state) => ({
      cameraByKey: {
        ...state.cameraByKey,

        [key]: {
          x: camera.x ?? 0,
          y: camera.y ?? 0,
          zoom: camera.zoom ?? 1,
          updatedAt: Date.now(),
        },
      },
    }));
  },

  resetCamera: (campaignId, mapId) => {
    const key = makeKey(campaignId, mapId);

    if (!key) return;

    set((state) => ({
      cameraByKey: {
        ...state.cameraByKey,

        [key]: {
          ...DEFAULT_CAMERA,
          updatedAt: Date.now(),
        },
      },
    }));
  },

  removeCamera: (campaignId, mapId) => {
    const key = makeKey(campaignId, mapId);

    if (!key) return;

    set((state) => {
      const next = { ...state.cameraByKey };
      delete next[key];

      return {
        cameraByKey: next,
      };
    });
  },

  clearAllCameras: () => {
    set({
      cameraByKey: {},
    });
  },

}));