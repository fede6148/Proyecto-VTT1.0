// ── src/api/asset.api.js ───────────────────────────────────────
import { client } from './client';

export const assetApi = {
  // Listar assets de una campaña, con filtro opcional por tipo
  list: (campaignId, type) =>
    client.get(`/campaigns/${campaignId}/assets`, {
      params: type ? { type } : {},
    }),

  // Subir un asset (FormData con campo "file" y query ?type=token|map|audio|other)
  upload: (campaignId, file, type = 'other', onProgress) => {
    const form = new FormData();
    form.append('file', file);
    return client.post(`/campaigns/${campaignId}/assets?type=${type}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: onProgress
        ? (e) => onProgress(Math.round((e.loaded * 100) / e.total))
        : undefined,
    });
  },

  // Eliminar un asset
  remove: (campaignId, assetId) =>
    client.delete(`/campaigns/${campaignId}/assets/${assetId}`),
};