
// ── src/store/campaign.store.js ────────────────────────────────
import { create } from 'zustand';
import { campaignApi } from '@/api/campaign.api';

export const useCampaignStore = create((set) => ({
  campaigns:  [],
  active:     null,   // campaña activa en la sesión
  isLoading:  false,
  error:      null,

  loadCampaigns: async () => {
    try {
      set({ isLoading: true, error: null });

      const { data } = await campaignApi.list();

      set({
        campaigns: data.campaigns ?? [],
        isLoading: false,
      });

    } catch (err) {
      console.error('Error loading campaigns:', err);

      set({
        isLoading: false,
        error: err?.response?.data?.message || 'Error al cargar campañas',
      });
    }
  },

  setActive: (campaign) => set({ active: campaign }),

  createCampaign: async (payload) => {
    const { data } = await campaignApi.create(payload);
    set((s) => ({ campaigns: [...s.campaigns, data.campaign] }));
    return data.campaign;
  },

  joinCampaign: async (inviteCode) => {
    const { data } = await campaignApi.join({ inviteCode });
    set((s) => ({ campaigns: [...s.campaigns, data.campaign] }));
    return data.campaign;
  },
}));

