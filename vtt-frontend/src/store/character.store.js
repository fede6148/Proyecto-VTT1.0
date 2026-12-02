// ── src/store/character.store.js ───────────────────────────────
import { create } from 'zustand';
import { characterApi } from '@/api/character.api';

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

export const useCharacterStore = create((set, get) => ({
  characters: {},
  isLoading: false,
  error: null,
  loadedCampaignId: null,

  loadForCampaign: async (campaignId, { force = false } = {}) => {
    if (!campaignId) return [];
    const state = get();

    if (!force && sameId(state.loadedCampaignId, campaignId) && Object.keys(state.characters).length > 0) {
      return Object.values(state.characters);
    }

    set({ isLoading: true, error: null });

    try {
      const { data } = await characterApi.list(campaignId);
      const list = data.characters ?? [];
      const map = {};
      list.forEach((character) => {
        if (character?._id) map[character._id] = character;
      });

      set({
        characters: map,
        loadedCampaignId: campaignId,
        isLoading: false,
        error: null,
      });

      return list;
    } catch (err) {
      set({
        isLoading: false,
        error: err.response?.data?.error ?? err.message ?? 'Error cargando personajes',
      });
      return [];
    }
  },

  setCharacters: (characters, campaignId = null) => {
    const map = {};
    (characters ?? []).forEach((character) => {
      if (character?._id) map[character._id] = character;
    });

    set({
      characters: map,
      ...(campaignId && { loadedCampaignId: campaignId }),
    });
  },

  upsertCharacter: (character) => {
    if (!character?._id) return;
    set((state) => ({
      characters: {
        ...state.characters,
        [character._id]: {
          ...state.characters[character._id],
          ...character,
        },
      },
    }));
  },

  removeCharacter: (characterId) => set((state) => {
    const next = { ...state.characters };
    delete next[characterId];
    return { characters: next };
  }),

  clear: () => set({
    characters: {},
    isLoading: false,
    error: null,
    loadedCampaignId: null,
  }),
}));
