// ── src/store/compendium.store.js ─────────────────────────────
import { create } from 'zustand';
import { compendiumApi } from '@/api/compendium.api';

const toId = (value) => String(value?._id ?? value?.id ?? value ?? '');

export const useCompendiumStore = create((set, get) => ({
  creatures: {},
  isLoading: false,
  isSaving: false,
  error: '',

  query: '',
  category: '',
  tag: '',

  // Criatura seleccionada para colocar en el mapa con click.
  placementCreatureId: null,

  // Encounter opcional para asociar tokens creados desde el Compendium.
  // null = token suelto del mapa.
  placementEncounterId: null,

  setPlacementCreatureId: (creatureId) => set({
    placementCreatureId: creatureId ? toId(creatureId) : null,
  }),

  setPlacementEncounterId: (encounterId) => set({
    placementEncounterId: encounterId ? toId(encounterId) : null,
  }),

  clearPlacementCreature: () => set({ placementCreatureId: null }),

  clearPlacementEncounter: () => set({ placementEncounterId: null }),

  setQuery: (query) => set({ query }),
  setCategory: (category) => set({ category }),
  setTag: (tag) => set({ tag }),

  clear: () => set({
    creatures: {},
    isLoading: false,
    isSaving: false,
    error: '',
    query: '',
    category: '',
    tag: '',
    placementCreatureId: null,
    placementEncounterId: null,
  }),

  list: async (campaignId, options = {}) => {
    set({ isLoading: true, error: '' });

    try {
      const params = {
        ...(get().query ? { q: get().query } : {}),
        ...(get().category ? { category: get().category } : {}),
        ...(get().tag ? { tag: get().tag } : {}),
        ...(options.includeArchived ? { includeArchived: true } : {}),
      };

      const { data } = await compendiumApi.list(campaignId, params);
      const creatures = {};

      (data.creatures ?? []).forEach((creature) => {
        creatures[toId(creature)] = creature;
      });

      set({ creatures, isLoading: false });
      return data.creatures ?? [];
    } catch (err) {
      const error = err.response?.data?.error ?? 'Error al cargar compendium';
      set({ error, isLoading: false });
      throw err;
    }
  },

  create: async (campaignId, payload) => {
    set({ isSaving: true, error: '' });

    try {
      const { data } = await compendiumApi.create(campaignId, payload);
      const creature = data.creature;

      set((s) => ({
        creatures: {
          ...s.creatures,
          [toId(creature)]: creature,
        },
        isSaving: false,
      }));

      return creature;
    } catch (err) {
      const error = err.response?.data?.error ?? 'Error al crear criatura';
      set({ error, isSaving: false });
      throw err;
    }
  },

  update: async (campaignId, creatureId, payload) => {
    set({ isSaving: true, error: '' });

    try {
      const { data } = await compendiumApi.update(campaignId, creatureId, payload);
      const creature = data.creature;

      set((s) => ({
        creatures: {
          ...s.creatures,
          [toId(creature)]: creature,
        },
        isSaving: false,
      }));

      return creature;
    } catch (err) {
      const error = err.response?.data?.error ?? 'Error al actualizar criatura';
      set({ error, isSaving: false });
      throw err;
    }
  },

  remove: async (campaignId, creatureId) => {
    set({ isSaving: true, error: '' });

    try {
      await compendiumApi.remove(campaignId, creatureId);

      set((s) => {
        const next = { ...s.creatures };
        delete next[toId(creatureId)];

        return {
          creatures: next,
          isSaving: false,
        };
      });
    } catch (err) {
      const error = err.response?.data?.error ?? 'Error al eliminar criatura';
      set({ error, isSaving: false });
      throw err;
    }
  },

  spawn: async (campaignId, creatureId, payload) => {
    set({ isSaving: true, error: '' });

    try {
      const { data } = await compendiumApi.spawn(campaignId, creatureId, payload);
      set({ isSaving: false });
      return data;
    } catch (err) {
      const error = err.response?.data?.error ?? 'Error al crear token desde criatura';
      set({ error, isSaving: false });
      throw err;
    }
  },
}));
