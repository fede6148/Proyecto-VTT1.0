// ── src/game/vision/vision.socket.js ──────────────────────────

const visionService = require('./vision.service');
const perm = require('../../services/permission.service');

const roomFor = (campaignId) => `campaign:${campaignId}`;

const emitFogUpdate = (io, campaignId, payload) => {
  io.to(roomFor(campaignId)).emit('scene:fog:update', payload);
};

module.exports = (io, socket) => {
  const { user } = socket;

  socket.on('scene:fog:sync', async ({ campaignId, mapId }) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);

      const payload = isGM
        ? await visionService.syncFog(campaignId, mapId)
        : await visionService.recalculateForTokens(campaignId, mapId, {
            ownerId: user.id,
            persist: false,
          });

      socket.emit('scene:fog:update', payload);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'scene:fog:sync',
        msg: err.message,
      });
    }
  });

  socket.on('scene:fog:reset', async ({ campaignId, mapId }) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);
      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'scene:fog:reset',
          msg: 'GM only',
        });
      }

      const payload = await visionService.resetFog(campaignId, mapId);
      emitFogUpdate(io, campaignId, payload);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'scene:fog:reset',
        msg: err.message,
      });
    }
  });

  socket.on('scene:fog:reveal-all', async ({ campaignId, mapId }) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);
      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'scene:fog:reveal-all',
          msg: 'GM only',
        });
      }

      const payload = await visionService.revealAll(campaignId, mapId);
      emitFogUpdate(io, campaignId, payload);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'scene:fog:reveal-all',
        msg: err.message,
      });
    }
  });

  socket.on('scene:fog:hide-all', async ({ campaignId, mapId }) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);
      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'scene:fog:hide-all',
          msg: 'GM only',
        });
      }

      const payload = await visionService.hideAll(campaignId, mapId);
      emitFogUpdate(io, campaignId, payload);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'scene:fog:hide-all',
        msg: err.message,
      });
    }
  });

  socket.on('scene:fog:reveal-area', async ({ campaignId, mapId, area }) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);
      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'scene:fog:reveal-area',
          msg: 'GM only',
        });
      }

      const payload = await visionService.revealArea(campaignId, mapId, area);
      emitFogUpdate(io, campaignId, payload);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'scene:fog:reveal-area',
        msg: err.message,
      });
    }
  });

  socket.on('scene:fog:hide-area', async ({ campaignId, mapId, area }) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);
      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'scene:fog:hide-area',
          msg: 'GM only',
        });
      }

      const payload = await visionService.hideArea(campaignId, mapId, area);
      emitFogUpdate(io, campaignId, payload);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'scene:fog:hide-area',
        msg: err.message,
      });
    }
  });
};