// ── src/store/ui.store.js ──────────────────────────────────────
import { create } from 'zustand';

export const useUiStore = create((set, get) => ({
  // Paneles laterales
  chatOpen:       true,
  initiativeOpen: false,
  assetsOpen:     false,
  characterOpen:  false,

  // Preview de grilla
  previewGrid: null,

  // Calibración de grilla
  gridCalibration: null,
  gridMethod: 'fixed',

  // Miembros de la campaña
  campaignMembers: [],

  // Tool activa
  activeTool: 'select',

  // Medición
  measureStart:   null,
  measureCurrent: null,
  coneAngle:      45,

  // Pared siendo dibujada (drag activo en herramienta 'wall')
  wallInProgress: null,  // { x1, y1, x2, y2 }

  // Apertura siendo colocada (primer clic dado, esperando segundo)
  openingInProgress: null,  // { wallId, t1, t2, type }

  // Box selection / box delete (rect en coords mundo)
  boxSelect: null,  // { x0, y0, x1, y1, mode?: 'walls'|'openings'|'tokens' }

  // Sub-herramienta activa del panel de paredes
  wallSubTool: null,

  // Estado del GM para el renderer
  isGM:         false,
  selectedLightId: null,
  isEditingMap: false,

  // Callback registrado por useWallHistory para preguardado
  // GameCanvas lo llama antes de modificar paredes
  _wallSnapshotCb: null,

  // Solicitudes internas de cámara
  centerCurrentTurnRequestId: 0,
  centerMapCellRequest: null,

  // Toast notifications
  toasts: [],

  // Modales
  modal: null,

  // ── Actions ───────────────────────────────────────────────────
  toggleChat:       () => set((s) => ({ chatOpen:       !s.chatOpen })),
  toggleInitiative: () => set((s) => ({ initiativeOpen: !s.initiativeOpen })),
  setInitiativeOpen: (value) => set({ initiativeOpen: Boolean(value) }),
  toggleAssets:     () => set((s) => ({ assetsOpen:     !s.assetsOpen })),
  toggleCharacter:  () => set((s) => ({ characterOpen:  !s.characterOpen })),

  setCampaignMembers: (members) => set({ campaignMembers: members ?? [] }),

  setPreviewGrid:   (cols, rows) => set({ previewGrid: { cols: parseInt(cols) || 1, rows: parseInt(rows) || 1 } }),
  clearPreviewGrid: ()           => set({ previewGrid: null }),

  setGridCalibrationRect:   (rect)   => set(s => ({ gridCalibration: { ...(s.gridCalibration ?? {}), rect } })),
  setGridCalibrationResult: (result) => set(s => ({ gridCalibration: { ...(s.gridCalibration ?? {}), result } })),
  clearGridCalibration:     ()       => set({ gridCalibration: null }),
  setGridMethod:            (method) => set({ gridMethod: method }),

  setActiveTool: (tool) => set({ activeTool: tool }),

  setMeasureStart:   (cell) => set({ measureStart: cell, measureCurrent: cell }),
  setMeasureCurrent: (cell) => set({ measureCurrent: cell }),
  clearMeasure:      ()     => set({ measureStart: null, measureCurrent: null }),
  setConeAngle:      (deg)  => set({ coneAngle: deg }),

  setWallInProgress:   (wall) => set({ wallInProgress: wall }),
  clearWallInProgress: ()     => set({ wallInProgress: null }),

  setOpeningInProgress:   (op) => set({ openingInProgress: op }),
  clearOpeningInProgress: ()   => set({ openingInProgress: null }),

  setBoxSelect:   (rect) => set({ boxSelect: rect }),
  clearBoxSelect: ()     => set({ boxSelect: null }),

  setWallSubTool: (tool) => set({ wallSubTool: tool }),

  setIsGM:         (val) => set({ isGM: val }),
  setSelectedLightId: (id) => set({ selectedLightId: id }),
  setIsEditingMap: (val) => set({ isEditingMap: val }),

  requestCenterCurrentTurn: () => set((s) => ({
    centerCurrentTurnRequestId: s.centerCurrentTurnRequestId + 1,
  })),

  requestCenterMapCell: ({ col, row }) => set({
    centerMapCellRequest: {
      id: Date.now(),
      col,
      row,
    },
  }),

  // Registrar el callback de snapshot desde useWallHistory
  registerWallSnapshotCb: (cb) => set({ _wallSnapshotCb: cb }),
  unregisterWallSnapshotCb: ()  => set({ _wallSnapshotCb: null }),

  // Disparar snapshot — GameCanvas lo llama antes de modificar paredes
  triggerWallSnapshot: () => {
    const cb = get()._wallSnapshotCb;
    if (cb) cb();
  },

  openModal:  (type, props = {}) => set({ modal: { type, props } }),
  closeModal: ()                 => set({ modal: null }),

  addToast: (message, type = 'info', duration = 4000) => {
    const id = Date.now();
    set((s) => ({ toasts: [...s.toasts, { id, message, type }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter(t => t.id !== id) }));
    }, duration);
  },
  removeToast: (id) => set((s) => ({
    toasts: s.toasts.filter(t => t.id !== id),
  })),
}));
