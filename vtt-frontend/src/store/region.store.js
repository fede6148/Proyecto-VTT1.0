// ── src/store/region.store.js ──────────────────────────────────
/**
 * RegionStore — estado de regiones del mapa activo.
 *
 * Responsabilidades:
 *   - regions[]             lista de regiones del mapa
 *   - regionOccupancy       Map<regionId, Set<tokenId>> — quién está dentro
 *   - checkCrossings()      comparar posición anterior/nueva de un token
 *   - whileInsideTick()     evaluado periódicamente por el render loop
 */

import { create }              from 'zustand';
import { getRegionsAt,
         computeCrossings }    from '@/canvas/region.engine';
import { tryExecuteTrigger }   from '@/canvas/trigger.executor';

export const useRegionStore = create((set, get) => ({
  regions:         [],             // RegionSchema[]
  selectedRegionId: null,

  // Map<regionId, Set<tokenId>>
  // Se inicializa vacío; se actualiza con checkCrossings()
  regionOccupancy: new Map(),

  // Map<tokenId, Set<regionId>> — el inverso, para saber en qué
  // regiones está cada token (útil para while_inside tick)
  tokenRegionMap: new Map(),

  // ── Acciones básicas ───────────────────────────────────────
  setRegions:          (regions) => set({ regions }),
  setSelectedRegionId: (id)      => set({ selectedRegionId: id }),

  addRegion: (region) => set(s => ({
    regions: [...s.regions.filter(r => r._id !== region._id), region],
  })),

  updateRegion: (region) => set(s => ({
    regions: s.regions.map(r => r._id === region._id ? { ...r, ...region } : r),
  })),

  removeRegion: (regionId) => set(s => {
    // Limpiar occupancy
    const newOcc = new Map(s.regionOccupancy);
    newOcc.delete(regionId);
    const newTrm = new Map(s.tokenRegionMap);
    for (const [tid, rids] of newTrm) {
      rids.delete(regionId);
      if (rids.size === 0) newTrm.delete(tid);
    }
    return {
      regions:         s.regions.filter(r => r._id !== regionId),
      regionOccupancy: newOcc,
      tokenRegionMap:  newTrm,
    };
  }),

  // ── checkCrossings ─────────────────────────────────────────
  /**
   * Llamado por movement.engine después de cada movimiento de token.
   * Detecta entradas/salidas y dispara los triggers correspondientes.
   *
   * @param {string}   tokenId
   * @param {{ x,y }}  prevPos   posición anterior (coords mundo)
   * @param {{ x,y }}  nextPos   posición nueva
   * @param {string}   campaignId
   */
  checkCrossings: (tokenId, prevPos, nextPos, campaignId) => {
    const { regions, regionOccupancy, tokenRegionMap } = get();
    if (!regions.length) return;

    // Posición del token = centro de su celda
    const prevIds = tokenRegionMap.get(tokenId) ?? new Set();
    const nextIds = getRegionsAt(nextPos, regions);

    const { entered, exited } = computeCrossings(prevIds, nextIds);

    // Actualizar occupancy
    const newOcc = new Map(regionOccupancy);
    const newTrm = new Map(tokenRegionMap);

    for (const rid of entered) {
      if (!newOcc.has(rid)) newOcc.set(rid, new Set());
      newOcc.get(rid).add(tokenId);
    }
    for (const rid of exited) {
      newOcc.get(rid)?.delete(tokenId);
    }
    newTrm.set(tokenId, nextIds);

    set({ regionOccupancy: newOcc, tokenRegionMap: newTrm });

    // Disparar triggers de enter
    for (const rid of entered) {
      const region = regions.find(r => r._id === rid || r.id === rid);
      if (!region) continue;
      _fireTriggers(region, 'enter', tokenId, campaignId);
    }

    // Disparar triggers de exit
    for (const rid of exited) {
      const region = regions.find(r => r._id === rid || r.id === rid);
      if (!region) continue;
      _fireTriggers(region, 'exit', tokenId, campaignId);
    }
  },

  // ── whileInsideTick ────────────────────────────────────────
  /**
   * Llamado periódicamente por el render loop (useEffect con setInterval).
   * Dispara triggers de while_inside para todos los tokens dentro.
   *
   * @param {string} campaignId
   */
  whileInsideTick: (campaignId) => {
    const { regions, regionOccupancy } = get();

    for (const region of regions) {
      if (!region.active) continue;
      const rid      = region._id ?? region.id;
      const occupants = regionOccupancy.get(rid);
      if (!occupants?.size) continue;

      for (const tokenId of occupants) {
        _fireTriggers(region, 'while_inside', tokenId, campaignId);
      }
    }
  },

  // ── Limpiar al cambiar de mapa ─────────────────────────────
  clearRegions: () => set({
    regions:          [],
    selectedRegionId: null,
    regionOccupancy:  new Map(),
    tokenRegionMap:   new Map(),
  }),
}));

// ─── Helper interno ───────────────────────────────────────────

const _fireTriggers = (region, event, tokenId, campaignId) => {
  const allTriggers = region.triggers ?? [];

  for (const trigger of allTriggers) {
    tryExecuteTrigger({
      source:     'region',
      sourceId:   region._id ?? region.id,
      trigger,
      tokenId,
      campaignId,
      event,
    });
  }

  // GlobalTriggers se resuelven en el servidor
  // (el cliente solo sabe el id, no la definición completa)
  if (region.globalTriggerIds?.length) {
    // Emitir pedido al servidor para que evalúe los global triggers
    import('@/socket/emitters').then(({ emitRegionCheckGlobalTriggers }) => {
      emitRegionCheckGlobalTriggers({
        campaignId,
        regionId: region._id ?? region.id,
        globalTriggerIds: region.globalTriggerIds,
        tokenId,
        event,
      });
    });
  }
};
