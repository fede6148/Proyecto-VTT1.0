// ── src/api/compendium.api.js ─────────────────────────────────
import { client } from './client';

export const compendiumApi = {
  list: (campaignId, params = {}) =>
    client.get(`/campaigns/${campaignId}/compendium`, { params }),

  create: (campaignId, payload) =>
    client.post(`/campaigns/${campaignId}/compendium`, payload),

  update: (campaignId, creatureId, payload) =>
    client.patch(`/campaigns/${campaignId}/compendium/${creatureId}`, payload),

  remove: (campaignId, creatureId) =>
    client.delete(`/campaigns/${campaignId}/compendium/${creatureId}`),

  spawn: (campaignId, creatureId, payload) =>
    client.post(`/campaigns/${campaignId}/compendium/${creatureId}/spawn`, payload),
};
