// ── src/sockets/region.socket.js ──────────────────────────────
'use strict';

const { Region, GlobalTrigger } = require('../models/Region');
const permissionService         = require('../services/permission.service');
const TriggerService            = require('../services/trigger.service');

/**
 * Registra los handlers de socket para el sistema de regiones.
 *
 * @param {import('socket.io').Server} io
 * @param {import('socket.io').Socket} socket
 * @param {object} user  usuario autenticado
 */
module.exports = function registerRegionSocket(io, socket, user) {

  // ── region:list ────────────────────────────────────────────
  // Pedir todas las regiones de un mapa.
  // Payload: { campaignId, mapId }
  socket.on('region:list', async ({ campaignId, mapId }) => {
    if (!campaignId || !mapId) return;
    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);
      const filter = { campaignId, mapId };
      if (!isGM) filter.gmOnly = false; // jugadores no ven gmOnly

      const regions = await Region.find(filter).lean();
      socket.emit('region:list:response', { regions });
    } catch (err) {
      console.error('[region.socket] region:list error:', err);
    }
  });

  // ── region:add ─────────────────────────────────────────────
  // Crear o actualizar (upsert por _id). Solo GM.
  // Payload: { campaignId, region }
  socket.on('region:add', async ({ campaignId, region }) => {
    if (!campaignId || !region) return;
    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);
      if (!isGM) return socket.emit('vtt:error', { event: 'region:add', msg: 'GM only' });

      const saved = await Region.findOneAndUpdate(
        { _id: region._id ?? new require('mongoose').Types.ObjectId(), campaignId },
        { ...region, campaignId },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      ).lean();

      io.to('campaign:' + campaignId).emit('region:added', { region: saved });
    } catch (err) {
      console.error('[region.socket] region:add error:', err);
      socket.emit('vtt:error', { event: 'region:add', msg: 'Error al guardar región' });
    }
  });

  // ── region:update ──────────────────────────────────────────
  // Actualizar campos de una región existente. Solo GM.
  // Payload: { campaignId, regionId, changes }
  socket.on('region:update', async ({ campaignId, regionId, changes }) => {
    if (!campaignId || !regionId) return;
    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);
      if (!isGM) return socket.emit('vtt:error', { event: 'region:update', msg: 'GM only' });

      const updated = await Region.findOneAndUpdate(
        { _id: regionId, campaignId },
        { $set: changes },
        { new: true }
      ).lean();

      if (!updated) return socket.emit('vtt:error', { event: 'region:update', msg: 'Región no encontrada' });
      io.to('campaign:' + campaignId).emit('region:updated', { region: updated });
    } catch (err) {
      console.error('[region.socket] region:update error:', err);
    }
  });

  // ── region:delete ──────────────────────────────────────────
  // Payload: { campaignId, regionId }
  socket.on('region:delete', async ({ campaignId, regionId }) => {
    if (!campaignId || !regionId) return;
    try {
      const isGM = await permissionService.isGMOf(user.id, campaignId);
      if (!isGM) return socket.emit('vtt:error', { event: 'region:delete', msg: 'GM only' });

      await Region.deleteOne({ _id: regionId, campaignId });
      io.to('campaign:' + campaignId).emit('region:deleted', { regionId });
    } catch (err) {
      console.error('[region.socket] region:delete error:', err);
    }
  });

  // ── trigger:execute ────────────────────────────────────────
  // El frontend detectó un cruce y manda las acciones a ejecutar.
  // El servidor es quien ejecuta con efectos de red.
  // Payload: { campaignId, source, sourceId, triggerId, tokenId, event, actions }
  socket.on('trigger:execute', async (payload) => {
    const { campaignId, source, sourceId, triggerId, tokenId, event, actions } = payload;
    if (!campaignId || !actions?.length) return;

    try {
      // Verificar que el token existe y el usuario tiene permiso
      const member = await permissionService.getMember(user.id, campaignId);
      if (!member) return;

      // Delegar ejecución al TriggerService
      await TriggerService.execute({
        io,
        campaignId,
        source,
        sourceId,
        triggerId,
        tokenId,
        event,
        actions,
        executedBy: user.id,
      });

    } catch (err) {
      console.error('[region.socket] trigger:execute error:', err);
    }
  });

  // ── region:check_global_triggers ──────────────────────────
  // El frontend pide al servidor evaluar global triggers de una región.
  // Payload: { campaignId, regionId, globalTriggerIds, tokenId, event }
  socket.on('region:check_global_triggers', async ({ campaignId, regionId, globalTriggerIds, tokenId, event }) => {
    if (!campaignId || !globalTriggerIds?.length) return;
    try {
      const member = await permissionService.getMember(user.id, campaignId);
      if (!member) return;

      const globalTriggers = await GlobalTrigger.find({
        _id: { $in: globalTriggerIds },
        campaignId,
      }).lean();

      for (const gt of globalTriggers) {
        // El servidor evalúa la condición y si pasa, ejecuta las acciones
        await TriggerService.execute({
          io,
          campaignId,
          source:    'region',
          sourceId:  regionId,
          triggerId: gt.trigger.id,
          tokenId,
          event,
          actions:   gt.trigger.actions ?? [],
          condition: gt.trigger.condition,
          executedBy: user.id,
        });
      }
    } catch (err) {
      console.error('[region.socket] region:check_global_triggers error:', err);
    }
  });

};
