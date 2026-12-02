import { client } from './client';

export const mapApi = {
  list: (campaignId) =>
    client.get(`/campaigns/${campaignId}/maps`),

  getOne: (campaignId, mapId) =>
    client.get(`/campaigns/${campaignId}/maps/${mapId}`),

  create: (campaignId, payload) =>
    client.post(`/campaigns/${campaignId}/maps`, payload),

  update: (campaignId, mapId, payload) =>
    client.patch(`/campaigns/${campaignId}/maps/${mapId}`, payload),

  activate: (campaignId, mapId) =>
    client.post(`/campaigns/${campaignId}/maps/${mapId}/activate`),

  remove: (campaignId, mapId) =>
    client.delete(`/campaigns/${campaignId}/maps/${mapId}`),

  updateObstacles: (campaignId, mapId, obstacles) =>
    client.patch(
      `/campaigns/${campaignId}/maps/${mapId}/obstacles`,
      { obstacles }
    ),
};