// ── src/sockets/initiative.socket.js ──────────────────────────
const initiativeService = require('../services/initiative.service');

module.exports = (io, socket) => {
  const { user } = socket;

  const emitState = (campaignId, combat) =>
    initiativeService.emitInitiativeState(io, campaignId, combat);

  socket.on('initiative:startFromEncounters', async ({
    campaignId,
    encounterIds = [],
    rollMode = 'manual',
    npcInitiativeMode = 'group',
  } = {}, ack) => {
    try {
      if (!await initiativeService.isCampaignGM(user.id, campaignId)) {
        socket.emit('vtt:error', {
          event: 'initiative:startFromEncounters',
          msg: 'GM only',
        });

        return ack?.({
          ok: false,
          error: 'GM only',
        });
      }

      const combat = await initiativeService.startFromEncounters({
        campaignId,
        encounterIds,
        rollMode,
        npcInitiativeMode,
        createdBy: user.id,
      });

      const state = emitState(campaignId, combat);

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:startFromEncounters',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:addEncounterWave', async ({
    campaignId,
    encounterIds = [],
    rollMode = 'manual',
    npcInitiativeMode = 'group',
  } = {}, ack) => {
    try {
      if (!await initiativeService.isCampaignGM(user.id, campaignId)) {
        socket.emit('vtt:error', {
          event: 'initiative:addEncounterWave',
          msg: 'GM only',
        });

        return ack?.({
          ok: false,
          error: 'GM only',
        });
      }

      const combat = await initiativeService.addEncounterWave({
        campaignId,
        encounterIds,
        rollMode,
        npcInitiativeMode,
      });

      const state = emitState(campaignId, combat);

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:addEncounterWave',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  // Compatibilidad con inicio manual viejo.
  socket.on('initiative:start', async ({
    campaignId,
    combatants = [],
  } = {}, ack) => {
    try {
      if (!await initiativeService.isCampaignGM(user.id, campaignId)) {
        socket.emit('vtt:error', {
          event: 'initiative:start',
          msg: 'GM only',
        });

        return ack?.({
          ok: false,
          error: 'GM only',
        });
      }

      return ack?.({
        ok: false,
        error: 'initiative:start manual fue reemplazado por InitiativeCombat persistente.',
      });
    } catch (err) {
      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:roll', async ({
    campaignId,
    combatantId,
    modifier = null,
  } = {}, ack) => {
    try {
      const combat = await initiativeService.rollCombatant({
        userId: user.id,
        campaignId,
        combatantId,
        modifier,
      });

      const state = emitState(campaignId, combat);

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:roll',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:rollAll', async ({
    campaignId,
    includePlayers = false,
  } = {}, ack) => {
    try {
      const combat = await initiativeService.rollMissingNPC({
        userId: user.id,
        campaignId,
        includePlayers,
      });

      const state = emitState(campaignId, combat);

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:rollAll',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:set', async ({
    campaignId,
    combatantId,
    value,
  } = {}, ack) => {
    try {
      const combat = await initiativeService.setCombatantInitiative({
        userId: user.id,
        campaignId,
        combatantId,
        value,
      });

      const state = emitState(campaignId, combat);

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:set',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:next', async ({
    campaignId,
  } = {}, ack) => {
    try {
      const combat = await initiativeService.nextTurn({
        userId: user.id,
        campaignId,
      });

      const state = emitState(campaignId, combat);

      const current = state?.combatants?.[state.currentIdx] ?? null;

      if (current) {
        io.to(initiativeService.roomFor(campaignId)).emit('initiative:turn', {
          combatant: current,
        });
      }

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:next',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:skip', async ({
    campaignId,
  } = {}, ack) => {
    try {
      const combat = await initiativeService.skipTurn({
        userId: user.id,
        campaignId,
      });

      const state = emitState(campaignId, combat);

      const current = state?.combatants?.[state.currentIdx] ?? null;

      if (current) {
        io.to(initiativeService.roomFor(campaignId)).emit('initiative:turn', {
          combatant: current,
        });
      }

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:skip',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:add', async ({
    campaignId,
    combatant = {},
  } = {}, ack) => {
    try {
      const combat = await initiativeService.addTokenToInitiative({
        userId: user.id,
        campaignId,
        tokenId: combatant.tokenId ?? combatant.id,
      });

      const state = emitState(campaignId, combat);

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:add',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:remove', async ({
    campaignId,
    combatantId,
  } = {}, ack) => {
    try {
      const combat = await initiativeService.removeCombatant({
        userId: user.id,
        campaignId,
        combatantId,
      });

      const state = emitState(campaignId, combat);

      const current = state?.combatants?.[state.currentIdx] ?? null;

      if (current) {
        io.to(initiativeService.roomFor(campaignId)).emit('initiative:turn', {
          combatant: current,
        });
      }

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:remove',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:end', async ({
    campaignId,
  } = {}, ack) => {
    try {
      await initiativeService.endCombat({
        userId: user.id,
        campaignId,
      });

      initiativeService.emitInitiativeEnded(io, campaignId);

      return ack?.({
        ok: true,
      });
    } catch (err) {
      socket.emit('vtt:error', {
        event: 'initiative:end',
        msg: err.message,
      });

      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });

  socket.on('initiative:sync', async ({
    campaignId,
  } = {}, ack) => {
    try {
      const combat = await initiativeService.findActiveCombat(campaignId);
      const state = combat
        ? initiativeService.asClientState(combat)
        : null;

      if (state) {
        socket.emit('initiative:state', state);
      }

      return ack?.({
        ok: true,
        state,
      });
    } catch (err) {
      return ack?.({
        ok: false,
        error: err.message,
      });
    }
  });
};
