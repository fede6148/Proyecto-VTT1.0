// ── src/api/character.api.js ───────────────────────────────────
import { client } from './client';

export const characterApi = {
  list:   (campaignId) => client.get(`/campaigns/${campaignId}/characters`),
  getOne: (campaignId, characterId) => client.get(`/campaigns/${campaignId}/characters/${characterId}`),
  create: (campaignId, data) => client.post(`/campaigns/${campaignId}/characters`, data),
  update: (campaignId, characterId, data) => client.patch(`/campaigns/${campaignId}/characters/${characterId}`, data),
  remove: (campaignId, characterId) => client.delete(`/campaigns/${campaignId}/characters/${characterId}`),
};
