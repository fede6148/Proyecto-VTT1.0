// ── src/services/trigger.service.js ───────────────────────────
'use strict';

/**
 * TriggerService — ejecuta las acciones de un trigger en el servidor.
 *
 * Cada acción tiene efectos de red (emitir socket events, modificar
 * DB, etc.). El frontend solo evalúa la condición y manda el payload;
 * el servidor ejecuta con autoridad.
 *
 * ACCIONES IMPLEMENTADAS:
 *   show_note       → region:note emitido a jugadores
 *   gm_note         → region:note emitido solo al GM
 *   chat_message    → chat:message emitido a la sala
 *   reveal_fog      → fog:patch aplicado en el área
 *   hide_fog        → fog:patch aplicado en el área
 *   change_light    → light:updated emitido a la sala
 *   play_sound      → region:sound emitido a la sala
 *   tp_token        → token:moved emitido a la sala
 *   tp_party        → múltiples token:moved
 *   set_var         → campaign:var:set persistido y emitido
 *   roll_table      → dice result en chat
 *   open_door       → opening:updated emitido
 *   close_door      → opening:updated emitido
 *   encounter_activate → encounter:updated emitido
 *   encounter_hide    → encounter:updated emitido
 */

const Map           = require('../models/Map');
const Token         = require('../models/token');
const Campaign      = require('../models/Campaign');
const fogService    = require('./fog.service');
const { v4: uuidv4 } = require('uuid');

class TriggerService {

  /**
   * @param {object} params
   * @param {import('socket.io').Server} params.io
   * @param {string}   params.campaignId
   * @param {string}   params.source        'region' | 'door' | etc.
   * @param {string}   params.sourceId
   * @param {string}   params.triggerId
   * @param {string}   params.tokenId
   * @param {string}   params.event         'enter' | 'exit' | 'while_inside'
   * @param {object[]} params.actions        ActionSchema[]
   * @param {string}   params.executedBy    userId
   */
  async execute(params) {
    const { io, campaignId, source, sourceId, triggerId,
            tokenId, event, actions, executedBy } = params;

    if (!actions?.length) return;

    const room = 'campaign:' + campaignId;

    // Obtener mapa activo y token una sola vez
    const [activeMap, token] = await Promise.all([
      Map.findOne({ campaignId, isActive: true }).lean(),
      tokenId ? Token.findById(tokenId).lean() : null,
    ]);

    // Ordenar acciones por prioridad (menor número = primero)
    const sorted = [...actions].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));

    for (const action of sorted) {
      try {
        await this._executeAction(action, {
          io, room, campaignId, activeMap, token,
          source, sourceId, triggerId, event, executedBy,
        });
      } catch (err) {
        console.error(`[TriggerService] Error en acción ${action.type}:`, err.message);
      }
    }

    // Emitir log de ejecución (útil para el panel del GM)
    io.to(room).emit('trigger:executed', {
      source, sourceId, triggerId, tokenId, event,
      executedAt: new Date().toISOString(),
    });
  }

  // ─── Dispatcher de acciones ──────────────────────────────────
  async _executeAction(action, ctx) {
    switch (action.type) {

      case 'show_note':
        return this._showNote(action, ctx, false);

      case 'gm_note':
        return this._showNote(action, ctx, true);

      case 'chat_message':
        return this._chatMessage(action, ctx);

      case 'reveal_fog':
        return this._modifyFog(action, ctx, 'reveal');

      case 'hide_fog':
        return this._modifyFog(action, ctx, 'hide');

      case 'change_light':
        return this._changeLight(action, ctx);

      case 'play_sound':
        return this._playSound(action, ctx);

      case 'tp_token':
        return this._teleportToken(action, ctx);

      case 'tp_party':
        return this._teleportParty(action, ctx);

      case 'set_var':
        return this._setVar(action, ctx);

      case 'roll_table':
        return this._rollTable(action, ctx);

      case 'open_door':
        return this._setDoor(action, ctx, true);

      case 'close_door':
        return this._setDoor(action, ctx, false);
      
      case 'encounter_activate':
        return this._setEncounterVisibility(action, ctx, true);

      case 'encounter_hide':
        return this._setEncounterVisibility(action, ctx, false);

      default:
        console.warn(`[TriggerService] Acción desconocida: ${action.type}`);
    }
  }

  // ─── show_note / gm_note ─────────────────────────────────────
  async _showNote(action, { io, room, campaignId, token }, gmOnly) {
    const payload = {
      id:        uuidv4(),
      text:      action.text ?? '',
      gmOnly:    gmOnly || action.gmOnly || false,
      tokenName: token?.name ?? null,
      triggeredAt: new Date().toISOString(),
    };

    if (gmOnly) {
      // Solo emitir al GM — la sala del GM es campaign:{id}:gm
      io.to(`campaign:${campaignId}:gm`).emit('region:note', payload);
    } else {
      io.to(room).emit('region:note', payload);
    }
  }

  // ─── chat_message ─────────────────────────────────────────────
  async _chatMessage(action, { io, room, token }) {
    io.to(room).emit('chat:message', {
      id:        uuidv4(),
      type:      'system',
      content:   action.text ?? '',
      speaker:   action.gmOnly ? 'GM' : (token?.name ?? 'Sistema'),
      timestamp: new Date().toISOString(),
    });
  }

  // ─── reveal_fog / hide_fog ────────────────────────────────────
  async _modifyFog(action, { io, room, campaignId, activeMap }, mode) {
    if (!activeMap || !action.fogRect) return;

    const { x, y, w, h } = action.fogRect;
    const cellSize = activeMap.cellSize ?? 64;
    const cols     = activeMap.cols     ?? 30;

    // Convertir rect mundo → celdas
    const c0 = Math.max(0, Math.floor(x / cellSize));
    const r0 = Math.max(0, Math.floor(y / cellSize));
    const c1 = Math.min(cols - 1, Math.ceil((x + w) / cellSize));
    const r1 = Math.min((activeMap.rows ?? 20) - 1, Math.ceil((y + h) / cellSize));

    const val = mode === 'reveal' ? 1 : 0;

    // Actualizar fog en DB
    const changed = [];
    const values  = [];
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        changed.push(r * cols + c);
        values.push(val);
      }
    }

    if (changed.length) {
      await fogService.applyPatch(campaignId, changed, values);
      io.to(room).emit('fog:patch', { changed, values });
    }
  }

  // ─── change_light ─────────────────────────────────────────────
  async _changeLight(action, { io, room, campaignId, activeMap }) {
    if (!activeMap || !action.lightId) return;

    const { lightAction, lightChanges, lightId } = action;

    switch (lightAction) {
      case 'enable':
        await Map.updateOne(
          { campaignId, isActive: true, 'lights.id': lightId },
          { $set: { 'lights.$.intensity': 0.85 } }
        );
        io.to(room).emit('light:updated', { lightId, changes: { intensity: 0.85 } });
        break;

      case 'disable':
        await Map.updateOne(
          { campaignId, isActive: true, 'lights.id': lightId },
          { $set: { 'lights.$.intensity': 0 } }
        );
        io.to(room).emit('light:updated', { lightId, changes: { intensity: 0 } });
        break;

      case 'toggle': {
        const map   = await Map.findOne({ campaignId, isActive: true }).lean();
        const light = map?.lights?.find(l => l.id === lightId);
        if (!light) break;
        const newIntensity = light.intensity > 0 ? 0 : 0.85;
        await Map.updateOne(
          { campaignId, isActive: true, 'lights.id': lightId },
          { $set: { 'lights.$.intensity': newIntensity } }
        );
        io.to(room).emit('light:updated', { lightId, changes: { intensity: newIntensity } });
        break;
      }

      case 'update': {
        if (!lightChanges) break;
        const fields = {};
        Object.entries(lightChanges).forEach(([k, v]) => {
          fields[`lights.$.${k}`] = v;
        });
        await Map.updateOne(
          { campaignId, isActive: true, 'lights.id': lightId },
          { $set: fields }
        );
        io.to(room).emit('light:updated', { lightId, changes: lightChanges });
        break;
      }
    }
  }

  // ─── play_sound ───────────────────────────────────────────────
  async _playSound(action, { io, room }) {
    if (!action.soundUrl) return;
    io.to(room).emit('region:sound', {
      url:    action.soundUrl,
      volume: action.soundVolume ?? 1.0,
      loop:   action.soundLoop   ?? false,
    });
  }

  // ─── tp_token ─────────────────────────────────────────────────
  async _teleportToken(action, { io, room, campaignId, token }) {
    const targetToken = action.tokenId
      ? await Token.findById(action.tokenId).lean()
      : token;

    if (!targetToken || !action.destination) return;

    const { x, y, mapId } = action.destination;
    const cellSize = 64; // default, se podría leer del mapa

    const newCol = Math.floor(x / cellSize);
    const newRow = Math.floor(y / cellSize);

    await Token.updateOne(
      { _id: targetToken._id },
      { $set: { col: newCol, row: newRow } }
    );

    io.to(room).emit('token:moved', {
      tokenId: targetToken._id.toString(),
      col:     newCol,
      row:     newRow,
    });

    // Si hay cambio de mapa, emitir evento separado
    if (mapId && mapId !== targetToken.mapId?.toString()) {
      io.to(room).emit('region:change_map', {
        tokenId: targetToken._id.toString(),
        mapId,
        x, y,
      });
    }
  }

  // ─── tp_party ─────────────────────────────────────────────────
  async _teleportParty(action, { io, room, campaignId }) {
    if (!action.destination) return;

    const tokens = await Token.find({
      campaignId,
      type: 'pc',
    }).lean();

    const { x, y } = action.destination;
    const cellSize  = 64;
    const baseCol   = Math.floor(x / cellSize);
    const baseRow   = Math.floor(y / cellSize);

    // Distribuir tokens en formación alrededor del punto destino
    const offsets = [
      [0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]
    ];

    for (let i = 0; i < tokens.length; i++) {
      const [dc, dr] = offsets[i % offsets.length];
      const newCol   = baseCol + dc;
      const newRow   = baseRow + dr;

      await Token.updateOne({ _id: tokens[i]._id }, { $set: { col: newCol, row: newRow } });
      io.to(room).emit('token:moved', {
        tokenId: tokens[i]._id.toString(),
        col: newCol,
        row: newRow,
      });
    }
  }

  // ─── set_var ──────────────────────────────────────────────────
  async _setVar(action, { io, room, campaignId }) {
    if (!action.varKey) return;

    const key   = `vars.${action.varKey}`;
    const value = action.varValue ?? null;

    await Campaign.updateOne(
      { _id: campaignId },
      { $set: { [key]: value } }
    );

    io.to(room).emit('campaign:var:updated', {
      key:   action.varKey,
      value: action.varValue,
    });
  }

  // ─── roll_table ───────────────────────────────────────────────
  async _rollTable(action, { io, room }) {
    // Implementación básica — tirar 1d20 y mostrar resultado
    // TODO: conectar con sistema de tablas cuando se implemente
    const roll   = Math.floor(Math.random() * 20) + 1;
    const result = `🎲 Tabla aleatoria: resultado **${roll}**`;

    io.to(room).emit('chat:message', {
      id:        uuidv4(),
      type:      'roll',
      content:   result,
      speaker:   'Sistema',
      timestamp: new Date().toISOString(),
    });
  }

  // ─── open_door / close_door ───────────────────────────────────
  async _setDoor(action, { io, room, campaignId }, open) {
    if (!action.openingId) return;

    await Map.updateOne(
      { campaignId, isActive: true, 'openings.id': action.openingId },
      { $set: { 'openings.$.open': open } }
    );

    io.to(room).emit('opening:toggled', {
      openingId: action.openingId,
      open,
    });
  }


// ─── encounter_activate / encounter_hide ─────────────────────

  async _setEncounterVisibility(
    action,
    { io, room, campaignId, activeMap },
    visible
  ) {
    const encounterName = String(action.encounterName ?? '').trim();

    if (!encounterName) return;

    const mapId = action.mapId ?? activeMap?._id ?? null;
    const mapIdString = mapId ? String(mapId) : null;

    const query = {
      campaignId,
      visibilityGroup: encounterName,
      isPlayerToken: false,
      ownerId: { $in: [null, undefined] },
      characterId: { $in: [null, undefined] },
    };

    if (mapId) {
      query.mapId = mapId;
    }

  const tokens = await Token.find(query).lean();

if (!tokens.length) return;

await Token.updateMany(query, {
  $set: {
    isVisible: visible,
  },
});

  const updatedTokens = tokens.map(token => ({
    ...token,
    isVisible: visible,
  }));

  io.to(room).emit('encounter:updated', {
    encounterName,
    visible,
    mapId: mapIdString,
    tokenIds: tokens.map(t => t._id.toString()),
  });

  io.to(room).emit('token:list:update', {
    mapId: mapIdString,
    tokens: updatedTokens,
  });

  io.to(room).emit('token:list:dirty', {
    reason: 'encounter_visibility_changed',
    encounterName,
    mapId: mapIdString,
  });
  }
}
module.exports = new TriggerService();
