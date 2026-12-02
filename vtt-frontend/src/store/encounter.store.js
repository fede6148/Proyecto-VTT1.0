// ── src/store/encounter.store.js ──────────────────────────────
import { create } from 'zustand';
import { encounterApi } from '@/api/encounter.api';

export const useEncounterStore = create((set, get) => ({
  encounters: {},
  loading: false,
  error: '',

  setEncounters(encounters = []) {
    const byId = {};

    encounters.forEach(encounter => {
      if (encounter?._id) {
        byId[encounter._id] = encounter;
      }
    });

    set({
      encounters: byId,
      error: '',
    });
  },

  clearEncounters() {
    set({
      encounters: {},
      loading: false,
      error: '',
    });
  },

  async loadEncounters(campaignId, mapId) {
    if (!campaignId) return [];

    set({ loading: true, error: '' });

    try {
      const encounters = await encounterApi.list(campaignId, mapId);

      get().setEncounters(encounters);

      set({ loading: false });
      return encounters;
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        err?.message ||
        'No se pudieron cargar los encuentros.';

      set({
        loading: false,
        error: message,
      });

      return [];
    }
  },

  async createEncounter(campaignId, payload) {
    set({ loading: true, error: '' });

    try {
      const encounter = await encounterApi.create(campaignId, payload);

      set(state => ({
        encounters: {
          ...state.encounters,
          [encounter._id]: encounter,
        },
        loading: false,
      }));

      return encounter;
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        err?.message ||
        'No se pudo crear el encuentro.';

      set({
        loading: false,
        error: message,
      });

      return null;
    }
  },

  async updateEncounter(campaignId, encounterId, patch) {
    if (!encounterId) return null;

    set({ loading: true, error: '' });

    try {
      const encounter = await encounterApi.update(
        campaignId,
        encounterId,
        patch
      );

      set(state => ({
        encounters: {
          ...state.encounters,
          [encounter._id]: encounter,
        },
        loading: false,
      }));

      return encounter;
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        err?.message ||
        'No se pudo actualizar el encuentro.';

      set({
        loading: false,
        error: message,
      });

      return null;
    }
  },

  async deleteEncounter(campaignId, encounterId) {
    if (!encounterId) return false;

    set({ loading: true, error: '' });

    try {
      const deletedId = await encounterApi.remove(campaignId, encounterId);

      set(state => {
        const next = { ...state.encounters };
        delete next[deletedId];

        return {
          encounters: next,
          loading: false,
        };
      });

      return true;
    } catch (err) {
      const message =
        err?.response?.data?.error ||
        err?.message ||
        'No se pudo eliminar el encuentro.';

      set({
        loading: false,
        error: message,
      });

      return false;
    }
  },
}));