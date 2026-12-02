/**
 * token.socket.js
 *
 * Backend-authoritative token management.
 */

const sceneSyncService       = require('../services/sceneSync.service');
const tokenCollisionService  = require('../services/token.collision.service');
const initiativeService      = require('../services/initiative.service');

const Token     = require('../models/token');
const Character = require('../models/character');
const Map       = require('../models/Map');
const perm      = require('../services/permission.service');

const roomFor = (campaignId) => `campaign:${campaignId}`;
const sameId = (a, b) => String(a ?? '') === String(b ?? '');

const formationOffsets = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1],
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [2, 0], [-2, 0], [0, 2], [0, -2],
];

const getUserId = (user) => user?.id || user?._id;

const canControlToken = ({ token, user, isGM = false }) => {
  if (!token || !user) return false;
  if (isGM) return true;

  return sameId(token.ownerId, getUserId(user));
};

const assertMapInCampaign = async (campaignId, mapId) => {
  const map = await Map.findOne(
    { _id: mapId, campaignId },
    '_id name cols rows'
  ).lean();

  if (!map) {
    throw new Error('Map not found');
  }

  return map;
};

const getCharacterInCampaign = async (campaignId, characterId) => {
  if (!characterId) return null;

  const character = await Character.findOne({
    _id: characterId,
    campaignId,
  }).lean();

  if (!character) {
    throw new Error('Character not found');
  }

  return character;
};

const resolveOwnerId = async ({
  campaignId,
  characterId,
  ownerId,
  fallbackOwnerId,
  isPlayerToken = false,
}) => {
  if (characterId) {
    const character = await getCharacterInCampaign(campaignId, characterId);
    return character.ownerId;
  }

  if (ownerId) {
    return ownerId;
  }

  // Sólo los tokens de jugador necesitan dueño real.
  if (isPlayerToken) {
    return fallbackOwnerId;
  }

  // NPC / monstruo / enemigo sin dueño directo.
  return null;
};

module.exports = (io, socket) => {
  const { user } = socket;

  socket.on('token:list:owned', async ({ campaignId, mapId } = {}, ack) => {
    try {
      if (!user) {
        return ack?.({ ok: false, error: 'No autenticado' });
      }

      if (!campaignId) {
        return ack?.({ ok: false, error: 'campaignId requerido' });
      }

      const isGM = await perm.isGMOf(user.id, campaignId);

      const query = { campaignId };

      if (mapId) {
        query.mapId = mapId;
      }

      if (!isGM) {
        query.ownerId = user.id;
        query.isPlayerToken = true;
      }

      const tokens = await Token.find(query).lean();

      return ack?.({
        ok: true,
        tokens,
      });
    } catch (err) {
      console.error('[token:list:owned]', err);

      return ack?.({
        ok: false,
        error: 'Error listando tokens del jugador',
      });
    }
  });

  socket.on('token:create', async (payload, ack) => {
    try {
      const { campaignId, mapId } = payload;

      const isGM = await perm.isGMOf(user.id, campaignId);

      if (!isGM) {
        socket.emit('vtt:error', {
          event: 'token:create',
          msg: 'GM only',
        });

        return ack?.({ ok: false, error: 'GM only' });
      }

      await assertMapInCampaign(campaignId, mapId);

      const ownerId = await resolveOwnerId({
        campaignId,
        characterId: payload.characterId || null,
        ownerId: payload.ownerId || null,
        fallbackOwnerId: user.id,
        isPlayerToken: payload.isPlayerToken ?? false,
      });

      const isPlayerToken = payload.isPlayerToken ?? false;
      const hasOwner = Boolean(ownerId) || Boolean(payload.characterId);

      const token = await Token.create({
        campaignId,
        mapId,
        ownerId,
        characterId:   payload.characterId || null,
        name:          payload.name,
        imageUrl:      payload.imageUrl || null,
        col:           payload.col ?? 0,
        row:           payload.row ?? 0,
        sizeInCells:   payload.sizeInCells ?? 1,
        visionRadius:  payload.visionRadius ?? 6,
        visionRangeFeet: payload.visionRangeFeet ?? ((payload.visionRadius ?? 6) * 5),
        visionEnabled: payload.visionEnabled ?? true,
        isPlayerToken,
        hp:            payload.hp ?? { current: 0, max: 0 },
        conditions:    payload.conditions ?? [],
        stats:         payload.stats ?? {},

        // Encounter real + compatibilidad con visibilityGroup.
        // Tokens de jugador o tokens controlados por jugador quedan fuera de encuentros.
        isVisible: isPlayerToken || hasOwner
          ? true
          : (payload.isVisible ?? true),

        visibilityGroup: !isPlayerToken && !hasOwner
          ? payload.visibilityGroup || null
          : null,

        encounterId: !isPlayerToken && !hasOwner
          ? payload.encounterId || null
          : null,
      });

      await sceneSyncService.syncVisionAndVisibleTokensForMap(io, campaignId, token.mapId);

      return ack?.({ ok: true, token });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'token:create',
        msg: err.message,
      });

      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('token:delete', async ({ campaignId, tokenId }, ack) => {
    try {
      const token = await Token.findById(tokenId).lean();

      if (!token) {
        socket.emit('vtt:error', {
          event: 'token:delete',
          msg: 'Token not found',
        });

        return ack?.({ ok: false, error: 'Token not found' });
      }

      if (!sameId(token.campaignId, campaignId)) {
        socket.emit('vtt:error', {
          event: 'token:delete',
          msg: 'Campaign mismatch',
        });

        return ack?.({ ok: false, error: 'Campaign mismatch' });
      }

      const isGM = await perm.isGMOf(user.id, campaignId);
      const canMove = await perm.canMoveToken(user.id, campaignId, tokenId);

      if (!isGM && !canMove) {
        socket.emit('vtt:error', {
          event: 'token:delete',
          msg: 'Not allowed',
        });

        return ack?.({ ok: false, error: 'Not allowed' });
      }

      await Token.findByIdAndDelete(tokenId);

      io.to(roomFor(campaignId)).emit('token:deleted', {
        tokenId,
        mapId: token.mapId?.toString(),
      });

      if (token.mapId) {
        await sceneSyncService.syncVisionAndVisibleTokensForMap(io, campaignId, token.mapId);
      }

      return ack?.({ ok: true });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'token:delete',
        msg: err.message,
      });

      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('token:move', async ({ campaignId, tokenId, col, row }, ack) => {
    try {
      const token = await Token.findById(tokenId).lean();

      if (!token) {
        socket.emit('vtt:error', {
          event: 'token:move',
          msg: 'Token not found',
        });

        return ack?.({
          ok: false,
          error: 'Token not found',
        });
      }

      if (!sameId(token.campaignId, campaignId)) {
        socket.emit('vtt:error', {
          event: 'token:move',
          msg: 'Campaign mismatch',
        });

        return ack?.({
          ok: false,
          error: 'Campaign mismatch',
        });
      }

      const isGM = await perm.isGMOf(user.id, campaignId);

      if (!canControlToken({ token, user, isGM })) {
        socket.emit('vtt:error', {
          event: 'token:move',
          msg: 'Not allowed',
        });

        return ack?.({
          ok: false,
          error: 'Not allowed',
        });
      }

      // ─────────────────────────────────────────────
      // D.3 — Token Collision
      // ─────────────────────────────────────────────

      const collision =
        await tokenCollisionService.canMoveTokenTo({
          campaignId,
          mapId: token.mapId,
          tokenId: token._id,
          col,
          row,
          size: token.sizeInCells ?? 1,
        });

      if (!collision.allowed) {
        socket.emit('token:move:rejected', {
          tokenId: token._id,
          reason: 'TOKEN_COLLISION',
          blockingTokenId: collision.blockingToken?._id,
          col: token.col,
          row: token.row,
        });

        return ack?.({
          ok: false,
          error: 'TOKEN_COLLISION',
        });
      }

      const updated = await Token.findByIdAndUpdate(
        tokenId,
        {
          $set: {
            col,
            row,
          },
        },
        {
          new: true,
        }
      ).lean();

      if (!updated) {
        socket.emit('vtt:error', {
          event: 'token:move',
          msg: 'Token update failed',
        });

        return ack?.({
          ok: false,
          error: 'Token update failed',
        });
      }

      if (updated.mapId) {
        await sceneSyncService.syncVisionAndVisibleTokensForMap(
          io,
          campaignId,
          updated.mapId
        );
      }

      return ack?.({
        ok: true,
        token: updated,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'token:move',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('token:transfer', async ({
    campaignId,
    tokenId,
    mapId,
    col = 0,
    row = 0,
  }, ack) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);

      if (!isGM) {
        socket.emit('vtt:error', {
          event: 'token:transfer',
          msg: 'GM only',
        });

        return ack?.({ ok: false, error: 'GM only' });
      }

      await assertMapInCampaign(campaignId, mapId);

      const token = await Token.findById(tokenId).lean();

      if (!token) {
        socket.emit('vtt:error', {
          event: 'token:transfer',
          msg: 'Token not found',
        });

        return ack?.({ ok: false, error: 'Token not found' });
      }

      if (!sameId(token.campaignId, campaignId)) {
        socket.emit('vtt:error', {
          event: 'token:transfer',
          msg: 'Campaign mismatch',
        });

        return ack?.({ ok: false, error: 'Campaign mismatch' });
      }

      const previousMapId = token.mapId?.toString();

      const updated = await Token.findByIdAndUpdate(
        tokenId,
        {
          $set: {
            mapId,
            col,
            row,
            isVisible: token.isVisible ?? true,
          },
        },
        {
          new: true,
        }
      ).lean();

      await sceneSyncService.syncManyMaps(io, campaignId, [
        previousMapId,
        updated?.mapId,
      ]);

      return ack?.({
        ok: true,
        token: updated,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'token:transfer',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('party:transfer', async ({
    campaignId,
    mapId,
    col = 0,
    row = 0,
    tokenIds = null,
  }, ack) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);

      if (!isGM) {
        socket.emit('vtt:error', {
          event: 'party:transfer',
          msg: 'GM only',
        });

        return ack?.({ ok: false, error: 'GM only' });
      }

      await assertMapInCampaign(campaignId, mapId);

      const query = {
        campaignId,
        isPlayerToken: true,
      };

      if (Array.isArray(tokenIds) && tokenIds.length > 0) {
        query._id = { $in: tokenIds };
      }

      const tokens = await Token.find(query).lean();

      const transferred = [];
      const affectedMaps = new Set();

      for (let i = 0; i < tokens.length; i += 1) {
        const [dc, dr] = formationOffsets[i % formationOffsets.length];

        const nextCol = Math.max(0, Number(col) + dc);
        const nextRow = Math.max(0, Number(row) + dr);

        if (tokens[i].mapId) {
          affectedMaps.add(tokens[i].mapId.toString());
        }

        const updated = await Token.findByIdAndUpdate(
          tokens[i]._id,
          {
            $set: {
              mapId,
              col: nextCol,
              row: nextRow,
              isVisible: tokens[i].isVisible ?? true,
            },
          },
          {
            new: true,
          }
        ).lean();

        transferred.push(updated);
      }

      affectedMaps.add(mapId.toString());

      await sceneSyncService.syncManyMaps(io, campaignId, [...affectedMaps]);

      return ack?.({
        ok: true,
        tokens: transferred,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'party:transfer',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('token:update', async ({ campaignId, tokenId, ...updates }, ack) => {
    try {
      const isGM = await perm.isGMOf(user.id, campaignId);

      const token = await Token.findById(
        tokenId,
        'ownerId characterId campaignId mapId isPlayerToken'
      ).lean();

      if (!token) {
        socket.emit('vtt:error', {
          event: 'token:update',
          msg: 'Token not found',
        });

        return ack?.({ ok: false, error: 'Token not found' });
      }

      if (!sameId(token.campaignId, campaignId)) {
        socket.emit('vtt:error', {
          event: 'token:update',
          msg: 'Campaign mismatch',
        });

        return ack?.({ ok: false, error: 'Campaign mismatch' });
      }

      const canMove = await perm.canMoveToken(user.id, campaignId, tokenId);

      if (!isGM && !canMove) {
        socket.emit('vtt:error', {
          event: 'token:update',
          msg: 'Not allowed',
        });

        return ack?.({ ok: false, error: 'Not allowed' });
      }

      const allowedForOwner = [
        'name',
        'imageUrl',
        'sizeInCells',
        'visionEnabled',
        'visionRangeFeet',
        'visionRadius',
        'conditions',
        'hp',
        'stats',
      ];

      const allowedForGM = [
        ...allowedForOwner,
        'isVisible',
        'isPlayerToken',
        'ownerId',
        'characterId',
        'visibilityGroup',
        'encounterId',
      ];

      const allowed = isGM ? allowedForGM : allowedForOwner;
      const patch = {};

      allowed.forEach((key) => {
        if (updates[key] !== undefined) {
          patch[key] = updates[key];
        }
      });

      if (patch.ownerId === '') {
        delete patch.ownerId;
      }

      if (patch.characterId === '') {
        patch.characterId = null;
      }

      if (patch.visibilityGroup === '') {
        patch.visibilityGroup = null;
      }

      if (patch.encounterId === '') {
        patch.encounterId = null;
      }

      if (patch.characterId) {
        const character = await getCharacterInCampaign(campaignId, patch.characterId);
        patch.ownerId = character.ownerId;

        // Un token vinculado a personaje/jugador no pertenece a encuentros.
        patch.isVisible = true;
        patch.visibilityGroup = null;
        patch.encounterId = null;
      }

      if (patch.ownerId) {
        // Un token controlado por jugador tampoco pertenece a encuentros.
        patch.isVisible = true;
        patch.visibilityGroup = null;
        patch.encounterId = null;
      }

      const updated = await Token.findByIdAndUpdate(
        tokenId,
        {
          $set: patch,
        },
        {
          new: true,
        }
      ).lean();

      if (updated?.mapId) {
        await sceneSyncService.syncVisionAndVisibleTokensForMap(io, campaignId, updated.mapId);
      }

      const shouldSyncInitiative =
        patch.hp !== undefined ||
        patch.conditions !== undefined;

      if (shouldSyncInitiative) {
        const initiativeCombat =
          await initiativeService.syncTokenHpToInitiative({
            campaignId,
            token: updated,
          });

        if (initiativeCombat) {
          initiativeService.emitInitiativeState(
            io,
            campaignId,
            initiativeCombat
          );
        }
      }

      return ack?.({
        ok: true,
        token: updated,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'token:update',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('token:hp', async ({ campaignId, tokenId, current, temp }, ack) => {
    try {
      const allowed = await perm.canMoveToken(user.id, campaignId, tokenId);

      if (!allowed) {
        socket.emit('vtt:error', {
          event: 'token:hp',
          msg: 'Not allowed',
        });

        return ack?.({ ok: false, error: 'Not allowed' });
      }

      const token = await Token.findById(tokenId).lean();

      if (!token) {
        socket.emit('vtt:error', {
          event: 'token:hp',
          msg: 'Token not found',
        });

        return ack?.({ ok: false, error: 'Token not found' });
      }

      if (!sameId(token.campaignId, campaignId)) {
        socket.emit('vtt:error', {
          event: 'token:hp',
          msg: 'Campaign mismatch',
        });

        return ack?.({ ok: false, error: 'Campaign mismatch' });
      }

      const maxHp = token.hp?.max ?? current;

      const clampedCurrent = Math.max(
        0,
        Math.min(Number(current), Number(maxHp))
      );

      const hpUpdate = {
        'hp.current': clampedCurrent,
      };

      if (temp !== undefined) {
        hpUpdate['hp.temp'] = Math.max(0, Number(temp));
      }

      let nextConditions = token.conditions ?? [];

      if (clampedCurrent === 0 && !nextConditions.includes('dying')) {
        nextConditions = [...nextConditions, 'dying'];
        hpUpdate.conditions = nextConditions;
      }

      if (clampedCurrent > 0 && nextConditions.includes('dying')) {
        nextConditions = nextConditions.filter((c) => c !== 'dying');
        hpUpdate.conditions = nextConditions;
      }

      const updatedToken = await Token.findByIdAndUpdate(
        tokenId,
        {
          $set: hpUpdate,
        },
        {
          new: true,
        }
      ).lean();

      if (token.characterId) {
        await Character.findByIdAndUpdate(token.characterId, {
          $set: {
            'hp.current': clampedCurrent,
          },
        });
      }

      if (updatedToken?.mapId) {
        await sceneSyncService.syncVisionAndVisibleTokensForMap(io, campaignId, updatedToken.mapId);
      }

      const initiativeCombat =
        await initiativeService.syncTokenHpToInitiative({
          campaignId,
          token: updatedToken,
        });

      if (initiativeCombat) {
        initiativeService.emitInitiativeState(
          io,
          campaignId,
          initiativeCombat
        );
      }

      return ack?.({
        ok: true,
        token: updatedToken,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'token:hp',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });
};
