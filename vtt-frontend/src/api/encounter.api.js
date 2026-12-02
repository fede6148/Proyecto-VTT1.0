// ── src/api/encounter.api.js ──────────────────────────────────
import { client } from './client';

export const encounterApi = {
  async list(campaignId, mapId) {
    const params = mapId ? { mapId } : {};

    const { data } = await client.get(
      `/campaigns/${campaignId}/encounters`,
      { params }
    );

    return data.encounters ?? [];
  },

  async create(campaignId, payload) {
    const { data } = await client.post(
      `/campaigns/${campaignId}/encounters`,
      payload
    );

    return data.encounter;
  },

  async update(campaignId, encounterId, patch) {
    const { data } = await client.patch(
      `/campaigns/${campaignId}/encounters/${encounterId}`,
      patch
    );

    return data.encounter;
  },

  async remove(campaignId, encounterId) {
    const { data } = await client.delete(
      `/campaigns/${campaignId}/encounters/${encounterId}`
    );

    return data.deletedId;
  },
};