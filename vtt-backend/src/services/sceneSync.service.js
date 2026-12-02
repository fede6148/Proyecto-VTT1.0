// ── src/services/sceneSync.service.js ──────────────────────────
/**
 * Sincronización autoritativa de escena:
 * - Recalcula fog/visión por usuario.
 * - Recalcula tokens visibles por usuario.
 * - Emite scene:fog:update y token:list:update a cada socket de campaña.
 *
 * Este servicio evita duplicar la misma lógica en token.socket.js,
 * map.socket.js y futuros sockets de regiones/efectos.
 */

const visionService = require('../game/vision/vision.service');
const tokenVisibilityService = require('./tokenVisibility.service');
const perm = require('./permission.service');

const roomFor = (campaignId) => `campaign:${campaignId}`;

const syncVisionAndVisibleTokensForMap = async (io, campaignId, mapId) => {
  try {
    if (!mapId) return;

    const sockets = await io.in(roomFor(campaignId)).fetchSockets();

    for (const clientSocket of sockets) {
      const socketUser = clientSocket.user;
      const userId = socketUser?.id || socketUser?._id;

      if (!userId) continue;

      const isGM = await perm.isGMOf(userId, campaignId);

      const fogPayload = isGM
        ? await visionService.recalculateForTokens(campaignId, mapId.toString(), {
            persist: true,
          })
        : await visionService.recalculateForTokens(campaignId, mapId.toString(), {
            ownerId: userId,
            persist: false,
          });

      const visibleTokens = await tokenVisibilityService.getVisibleTokensForUser({
        campaignId,
        mapId,
        userId,
        isGM,
        fogPayload,
      });

      clientSocket.emit('scene:fog:update', fogPayload);

      clientSocket.emit('token:list:update', {
        mapId: mapId.toString(),
        tokens: visibleTokens,
      });
    }
  } catch (err) {
    console.error('[sceneSync.syncVisionAndVisibleTokensForMap error]', {
      campaignId,
      mapId,
      message: err.message,
    });
  }
};

const syncManyMaps = async (io, campaignId, mapIds = []) => {
  const unique = new Set(
    (mapIds ?? [])
      .filter(Boolean)
      .map((id) => id.toString())
  );

  for (const mapId of unique) {
    await syncVisionAndVisibleTokensForMap(io, campaignId, mapId);
  }
};

module.exports = {
  syncVisionAndVisibleTokensForMap,
  syncManyMaps,
};
