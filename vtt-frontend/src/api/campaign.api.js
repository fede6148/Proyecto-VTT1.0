

// ── src/api/campaign.api.js ────────────────────────────────────

import { client } from './client';

export const campaignApi = {
  list:               ()           => client.get('/campaigns'),
  getOne:             (id)         => client.get(`/campaigns/${id}`),
  create:             (data)       => client.post('/campaigns', data),
  update:             (id, data)   => client.patch(`/campaigns/${id}`, data),
  join:               (data)       => client.post('/campaigns/join', data),
  leave:              (id, userId) => client.delete(`/campaigns/${id}/members/${userId}`),
  regenerateInvite:   (id)         => client.post(`/campaigns/${id}/invite/regenerate`),
  archive:            (id)         => client.post(`/campaigns/${id}/archive`),
  addSession:         (id, data)   => client.post(`/campaigns/${id}/sessions`, data),

  // Mapas
  listMaps:     (campaignId)          => client.get(`/campaigns/${campaignId}/maps`),
  createMap:    (campaignId, data)    => client.post(`/campaigns/${campaignId}/maps`, data),
  getMap:       (campaignId, mapId)   => client.get(`/campaigns/${campaignId}/maps/${mapId}`),
  updateMap:    (campaignId, mapId, d)=> client.patch(`/campaigns/${campaignId}/maps/${mapId}`, d),
  deleteMap:    (campaignId, mapId)   => client.delete(`/campaigns/${campaignId}/maps/${mapId}`),
  activateMap:  (campaignId, mapId)   => client.post(`/campaigns/${campaignId}/maps/${mapId}/activate`),
  setObstacles: (campaignId, mapId, d)=> client.patch(`/campaigns/${campaignId}/maps/${mapId}/obstacles`, d),

  // Assets
  listAssets:   (campaignId, type)    => client.get(`/campaigns/${campaignId}/assets`, { params: { type } }),
  uploadAsset:  (campaignId, type, file) => {
    const form = new FormData();
    form.append('file', file);
    form.append('type', type);
    return client.post(`/campaigns/${campaignId}/assets?type=${type}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
  deleteAsset:  (campaignId, assetId) => client.delete(`/campaigns/${campaignId}/assets/${assetId}`),

  // Personajes
  listCharacters:   (campaignId)          => client.get(`/campaigns/${campaignId}/characters`),
  getCharacter:     (campaignId, charId)  => client.get(`/campaigns/${campaignId}/characters/${charId}`),
  createCharacter:  (campaignId, data)    => client.post(`/campaigns/${campaignId}/characters`, data),
  updateCharacter:  (campaignId, charId, d)=>client.patch(`/campaigns/${campaignId}/characters/${charId}`, d),
  deleteCharacter:  (campaignId, charId)  => client.delete(`/campaigns/${campaignId}/characters/${charId}`),
};