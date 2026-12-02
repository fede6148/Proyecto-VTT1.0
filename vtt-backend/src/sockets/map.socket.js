// ── vtt-backend/src/sockets/map.socket.js ─────────────────────

const fogService             = require('../services/fog.service');
const permissionService      = require('../services/permission.service');
const tokenVisibilityService = require('../services/tokenVisibility.service');
const visionService          = require('../game/vision/vision.service');
const sceneSyncService       = require('../services/sceneSync.service');
const Map                    = require('../models/Map');

const roomFor = (campaignId) => 'campaign:' + campaignId;

const normalizeName = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

const isWaitingRoomMap = (map) => {
  const name = normalizeName(map?.name);
  return name.includes('sala de espera') || name.includes('waiting room');
};

const fullVisibleFog = (map) => ({
  mapId: map._id.toString(),
  cols: map.cols,
  rows: map.rows,
  grid: new Array((map.cols ?? 0) * (map.rows ?? 0)).fill(2),
  changed: [],
  values: [],
});

const syncGeometryVision = async (io, campaignId, mapId = null) => {
  if (!campaignId) return;

  let targetMapId = mapId?._id ?? mapId?.id ?? mapId;

  if (!targetMapId) {
    const activeMap = await Map.findOne(
      { campaignId, isActive: true },
      '_id'
    ).lean();

    targetMapId = activeMap?._id;
  }

  if (!targetMapId) return;

  await sceneSyncService.syncVisionAndVisibleTokensForMap(
    io,
    campaignId,
    targetMapId
  );
};

module.exports = (io, socket) => {
  const { user } = socket;

  // ── map:sync ─────────────────────────────────────────────────
  socket.on('map:sync', async ({ campaignId }) => {
    try {
      const isMember = await permissionService.isMember(user.id, campaignId);

      if (!isMember) {
        return socket.emit('vtt:error', {
          event: 'map:sync',
          msg: 'Not a member',
        });
      }

      const activeMap = await Map.findOne({
        campaignId,
        isActive: true,
      }).lean();

      if (!activeMap) {
        return socket.emit('map:state', {
          map: null,
          fog: null,
          tokens: [],
        });
      }

      const isGM = await permissionService.isGMOf(user.id, campaignId);

      let fogData;

      if (isWaitingRoomMap(activeMap)) {
        fogData = fullVisibleFog(activeMap);
      } else if (isGM) {
        fogData = await fogService.getGrid(campaignId, activeMap._id);
      } else {
        fogData = await visionService.recalculateForTokens(
          campaignId,
          activeMap._id.toString(),
          {
            ownerId: user.id,
            persist: false,
          }
        );
      }

      const tokens = await tokenVisibilityService.getVisibleTokensForUser({
        campaignId,
        mapId: activeMap._id,
        userId: user.id,
        isGM,
        fogPayload: fogData,
      });

      socket.emit('map:state', {
        map: activeMap,
        fog: fogData,
        tokens,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'map:sync',
        msg: err.message,
      });
    }
  });

  // ── fog:reveal ───────────────────────────────────────────────
  socket.on('fog:reveal', async ({ campaignId, mapId, area }) => {
    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'fog:reveal',
          msg: 'GM only',
        });
      }

      const patch = await fogService.reveal(campaignId, mapId ?? null, area);
      io.to(roomFor(campaignId)).emit('fog:patch', patch);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'fog:reveal',
        msg: err.message,
      });
    }
  });

  // ── fog:hide ─────────────────────────────────────────────────
  socket.on('fog:hide', async ({ campaignId, mapId, area }) => {
    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'fog:hide',
          msg: 'GM only',
        });
      }

      const patch = await fogService.hide(campaignId, mapId ?? null, area);
      io.to(roomFor(campaignId)).emit('fog:patch', patch);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'fog:hide',
        msg: err.message,
      });
    }
  });

  // ── fog:reset ────────────────────────────────────────────────
  socket.on('fog:reset', async ({ campaignId, mapId }) => {
    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'fog:reset',
          msg: 'GM only',
        });
      }

      const result = await fogService.reset(campaignId, mapId ?? null);
      io.to(roomFor(campaignId)).emit('fog:reset', result);
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'fog:reset',
        msg: err.message,
      });
    }
  });

  // ── wall:add ─────────────────────────────────────────────────
  socket.on('wall:add', async ({ campaignId, mapId, wall }) => {
    if (!campaignId || !wall?.id) return;

    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'wall:add',
          msg: 'GM only',
        });
      }

      const queryBase = mapId
        ? { _id: mapId, campaignId }
        : { campaignId, isActive: true };

      const existing = await Map.findOne({
        ...queryBase,
        'walls.id': wall.id,
      }, '_id');

      if (existing) {
        await Map.findOneAndUpdate(
          {
            ...queryBase,
            'walls.id': wall.id,
          },
          {
            $set: {
              'walls.$.x1':             wall.x1,
              'walls.$.y1':             wall.y1,
              'walls.$.x2':             wall.x2,
              'walls.$.y2':             wall.y2,
              'walls.$.blocksVision':   wall.blocksVision   ?? true,
              'walls.$.blocksMovement': wall.blocksMovement ?? true,
            },
          }
        );
      } else {
        await Map.findOneAndUpdate(queryBase, {
          $push: {
            walls: wall,
          },
        });
      }

      const targetMap = await Map.findOne(queryBase, '_id').lean();

      io.to(roomFor(campaignId)).emit('wall:added', {
        mapId: targetMap?._id?.toString(),
        wall,
      });

      await syncGeometryVision(io, campaignId, mapId);
    } catch (err) {
      console.error('[map.socket] wall:add error:', err);

      socket.emit('vtt:error', {
        event: 'wall:add',
        msg: 'Error al guardar la pared',
      });
    }
  });

  // ── wall:delete ──────────────────────────────────────────────
  socket.on('wall:delete', async ({ campaignId, mapId, wallId }) => {
    if (!campaignId || !wallId) return;

    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'wall:delete',
          msg: 'GM only',
        });
      }

      const queryBase = mapId
        ? { _id: mapId, campaignId }
        : { campaignId, isActive: true };

      const targetMap = await Map.findOneAndUpdate(
        queryBase,
        {
          $pull: {
            walls: { id: wallId },
            openings: { wallId },
          },
        },
        {
          new: true,
          projection: '_id',
        }
      ).lean();

      io.to(roomFor(campaignId)).emit('wall:deleted', {
        mapId: targetMap?._id?.toString(),
        wallId,
      });

      await syncGeometryVision(io, campaignId, mapId);
    } catch (err) {
      console.error('[map.socket] wall:delete error:', err);

      socket.emit('vtt:error', {
        event: 'wall:delete',
        msg: 'Error al eliminar la pared',
      });
    }
  });

  // ── opening:toggle ──────────────────────────────────────────
  socket.on('opening:toggle', async ({ campaignId, mapId, openingId, open }) => {
    if (!campaignId || !openingId) return;

    try {
      const isMember = await permissionService.isMember(user.id, campaignId);
      if (!isMember) return;

      const queryBase = mapId
        ? { _id: mapId, campaignId }
        : { campaignId, isActive: true };

      const map = await Map.findOne(queryBase, 'openings').lean();

      if (!map) return;

      const opening = map.openings?.find((o) => o.id === openingId);

      if (!opening) return;

      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (opening.locked && !isGM) return;

      await Map.findOneAndUpdate(
        {
          ...queryBase,
          'openings.id': openingId,
        },
        {
          $set: {
            'openings.$.open': open,
          },
        }
      );

      io.to(roomFor(campaignId)).emit('opening:toggled', {
        mapId: map._id.toString(),
        openingId,
        open,
      });

      await syncGeometryVision(io, campaignId, mapId);
    } catch (err) {
      console.error('[map.socket] opening:toggle error:', err);

      socket.emit('vtt:error', {
        event: 'opening:toggle',
        msg: 'Error al toggle apertura',
      });
    }
  });

  // ── opening:add ──────────────────────────────────────────────
  socket.on('opening:add', async ({ campaignId, mapId, opening }) => {
    if (!campaignId || !opening?.id) return;

    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'opening:add',
          msg: 'GM only',
        });
      }

      const queryBase = mapId
        ? { _id: mapId, campaignId }
        : { campaignId, isActive: true };

      const map = await Map.findOneAndUpdate(
        queryBase,
        {
          $push: {
            openings: opening,
          },
        },
        {
          new: true,
          projection: '_id',
        }
      ).lean();

      io.to(roomFor(campaignId)).emit('opening:added', {
        mapId: map?._id?.toString(),
        opening,
      });

      await syncGeometryVision(io, campaignId, mapId);
    } catch (err) {
      console.error('[map.socket] opening:add error:', err);

      socket.emit('vtt:error', {
        event: 'opening:add',
        msg: 'Error al agregar apertura',
      });
    }
  });

  // ── opening:update ───────────────────────────────────────────
  socket.on('opening:update', async ({ campaignId, mapId, opening }) => {
    if (!campaignId || !opening?.id) return;

    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'opening:update',
          msg: 'GM only',
        });
      }

      const fields = {};

      ['t1', 't2', 'type', 'open', 'locked', 'blocksVision', 'blocksMovement']
        .forEach((key) => {
          if (opening[key] !== undefined) {
            fields[`openings.$.${key}`] = opening[key];
          }
        });

      const queryBase = mapId
        ? { _id: mapId, campaignId }
        : { campaignId, isActive: true };

      const map = await Map.findOneAndUpdate(
        {
          ...queryBase,
          'openings.id': opening.id,
        },
        {
          $set: fields,
        },
        {
          new: true,
          projection: '_id',
        }
      ).lean();

      io.to(roomFor(campaignId)).emit('opening:updated', {
        mapId: map?._id?.toString(),
        opening,
      });

      await syncGeometryVision(io, campaignId, mapId);
    } catch (err) {
      console.error('[map.socket] opening:update error:', err);

      socket.emit('vtt:error', {
        event: 'opening:update',
        msg: 'Error al actualizar apertura',
      });
    }
  });

  // ── opening:delete ───────────────────────────────────────────
  socket.on('opening:delete', async ({ campaignId, mapId, openingId }) => {
    if (!campaignId || !openingId) return;

    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);

      if (!isGM) {
        return socket.emit('vtt:error', {
          event: 'opening:delete',
          msg: 'GM only',
        });
      }

      const queryBase = mapId
        ? { _id: mapId, campaignId }
        : { campaignId, isActive: true };

      const map = await Map.findOneAndUpdate(
        queryBase,
        {
          $pull: {
            openings: {
              id: openingId,
            },
          },
        },
        {
          new: true,
          projection: '_id',
        }
      ).lean();

      io.to(roomFor(campaignId)).emit('opening:deleted', {
        mapId: map?._id?.toString(),
        openingId,
      });

      await syncGeometryVision(io, campaignId, mapId);
    } catch (err) {
      console.error('[map.socket] opening:delete error:', err);

      socket.emit('vtt:error', {
        event: 'opening:delete',
        msg: 'Error al eliminar apertura',
      });
    }
  });

  // ── lighting:update legacy ───────────────────────────────────
  socket.on('lighting:update', ({ campaignId, lights }) => {
    socket.to(roomFor(campaignId)).emit('lighting:updated', lights);
  });
};