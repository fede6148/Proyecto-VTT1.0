// ── src/socket/emitters.js ─────────────────────────────────────
import { getSocket } from './socket';

const EMIT_TIMEOUT_MS = 5000;

const emit = (event, data, callback) => {
  const s = getSocket();

  if (!s) {
    console.warn(`[WS] Socket no inicializado al emitir: ${event}`);
    return;
  }

  if (s.connected) {
    s.emit(event, data, callback);
    return;
  }

  const timer = setTimeout(() => {
    s.off('connect', onConnect);
    console.warn(`[WS] Timeout esperando connect para emitir: ${event}`);
  }, EMIT_TIMEOUT_MS);

  const onConnect = () => {
    clearTimeout(timer);
    s.emit(event, data, callback);
  };

  s.once('connect', onConnect);
};

// ── Mapa / Tokens ─────────────────────────────────────────────
export const emitMapSync       = (campaignId)                    => emit('map:sync', { campaignId });
export const emitTokenListOwned = (campaignId, mapId, callback) =>
  emit('token:list:owned', { campaignId, mapId }, callback);
export const emitTokenMove     = (campaignId, tokenId, col, row) => emit('token:move', { campaignId, tokenId, col, row });
export const emitTokenTransfer = (campaignId, tokenId, mapId, col = 0, row = 0) =>
  emit('token:transfer', { campaignId, tokenId, mapId, col, row });
export const emitPartyTransfer = (campaignId, mapId, col = 0, row = 0, tokenIds = null, callback) =>
  emit('party:transfer', { campaignId, mapId, col, row, tokenIds }, callback);
export const emitTokenCreate   = (campaignId, payload)       => emit('token:create', { campaignId, ...payload });
export const emitTokenDelete   = (campaignId, tokenId)       => emit('token:delete', { campaignId, tokenId });
export const emitTokenUpdate   = (campaignId, tokenId, data) => emit('token:update', { campaignId, tokenId, ...data });
export const emitTokenHp       = (campaignId, tokenId, current, temp) =>
  emit('token:hp', { campaignId, tokenId, current, temp });
export const emitPing          = (campaignId, col, row) => emit('effect:ping', { campaignId, col, row });

// ── Fog backend-authoritative ─────────────────────────────────
export const emitSceneFogSync = (campaignId, mapId) =>
  emit('scene:fog:sync', { campaignId, mapId });
export const emitSceneFogReset = (campaignId, mapId) =>
  emit('scene:fog:reset', { campaignId, mapId });
export const emitSceneFogRevealAll = (campaignId, mapId) =>
  emit('scene:fog:reveal-all', { campaignId, mapId });
export const emitSceneFogHideAll = (campaignId, mapId) =>
  emit('scene:fog:hide-all', { campaignId, mapId });
export const emitSceneFogRevealArea = (campaignId, mapId, area) =>
  emit('scene:fog:reveal-area', { campaignId, mapId, area });
export const emitSceneFogHideArea = (campaignId, mapId, area) =>
  emit('scene:fog:hide-area', { campaignId, mapId, area });

// Compatibilidad temporal: no emitir eventos legacy.
export const emitFogReveal = (...args) => emitSceneFogRevealArea(args[0], args[2], args[1]);
export const emitFogHide   = (...args) => emitSceneFogHideArea(args[0], args[2], args[1]);
export const emitFogReset  = (...args) => emitSceneFogReset(args[0], args[1]);

// ── Paredes / Aperturas ───────────────────────────────────────
export const emitWallAdd    = (campaignId, wall)   => emit('wall:add', { campaignId, wall });
export const emitWallDelete = (campaignId, wallId) => emit('wall:delete', { campaignId, wallId });
export const emitOpeningToggle = (campaignId, openingId, open) =>
  emit('opening:toggle', { campaignId, openingId, open });
export const emitOpeningAdd = (campaignId, opening) => emit('opening:add', { campaignId, opening });
export const emitOpeningDelete = (campaignId, openingId) => emit('opening:delete', { campaignId, openingId });
export const emitOpeningUpdate = (campaignId, opening) => emit('opening:update', { campaignId, opening });

// ── Regiones / Triggers ───────────────────────────────────────
export const emitRegionList = (campaignId, mapId) => emit('region:list', { campaignId, mapId });
export const emitRegionAdd = (campaignId, region) => emit('region:add', { campaignId, region });
export const emitRegionUpdate = (campaignId, regionId, changes) => emit('region:update', { campaignId, regionId, changes });
export const emitRegionDelete = (campaignId, regionId) => emit('region:delete', { campaignId, regionId });
export const emitTriggerExecute = (payload) => emit('trigger:execute', payload);
export const emitRegionCheckGlobalTriggers = (payload) => emit('region:check_global_triggers', payload);

// ── Luces ─────────────────────────────────────────────────────
export const emitLightAdd = (campaignId, light) => emit('light:add', { campaignId, light });
export const emitLightDelete = (campaignId, lightId) => emit('light:delete', { campaignId, lightId });
export const emitLightUpdate = (campaignId, lightId, changes) => emit('light:update', { campaignId, lightId, changes });

// ── Chat ──────────────────────────────────────────────────────
export const emitChatMessage = (campaignId, content, characterName) => emit('chat:message', { campaignId, content, characterName });
export const emitChatWhisper = (campaignId, recipientId, recipientName, content) => emit('chat:whisper', { campaignId, recipientId, recipientName, content });
export const emitChatHistory = (campaignId, limit, before) => emit('chat:history', { campaignId, limit, before });
export const emitChatDelete = (campaignId, messageId) => emit('chat:delete', { campaignId, messageId });

// ── Dados ─────────────────────────────────────────────────────
export const emitDiceRoll = (campaignId, expression, isPrivate = false) => emit('dice:roll', { campaignId, expression, isPrivate });

// ── Iniciativa ────────────────────────────────────────────────
const normalizeEncounterInitiativeArgs = (
  encounterIdsOrOptions = [],
  optionsOrCallback = {},
  maybeCallback
) => {
  let encounterIds = [];
  let options = {};
  let callback = maybeCallback;

  if (Array.isArray(encounterIdsOrOptions)) {
    encounterIds = encounterIdsOrOptions;

    if (typeof optionsOrCallback === 'function') {
      callback = optionsOrCallback;
    } else {
      options = optionsOrCallback ?? {};
    }
  } else if (
    encounterIdsOrOptions &&
    typeof encounterIdsOrOptions === 'object'
  ) {
    encounterIds = encounterIdsOrOptions.encounterIds ?? [];
    options = encounterIdsOrOptions;

    if (typeof optionsOrCallback === 'function') {
      callback = optionsOrCallback;
    }
  } else if (typeof optionsOrCallback === 'function') {
    callback = optionsOrCallback;
  }

  const rollMode =
    options.rollMode ??
    options.mode ??
    'manual';

  const npcInitiativeMode =
    options.npcInitiativeMode ??
    options.npcMode ??
    'group';

  return {
    encounterIds,
    rollMode,
    npcInitiativeMode,
    callback,
  };
};

export const emitInitiativeStart = (
  campaignId,
  combatants,
  callback
) =>
  emit(
    'initiative:start',
    {
      campaignId,
      combatants,
    },
    callback
  );

export const emitInitiativeStartFromEncounters = (
  campaignId,
  encounterIdsOrOptions = [],
  optionsOrCallback = {},
  maybeCallback
) => {
  const {
    encounterIds,
    rollMode,
    npcInitiativeMode,
    callback,
  } = normalizeEncounterInitiativeArgs(
    encounterIdsOrOptions,
    optionsOrCallback,
    maybeCallback
  );

  return emit(
    'initiative:startFromEncounters',
    {
      campaignId,
      encounterIds,
      rollMode,
      npcInitiativeMode,
    },
    callback
  );
};

export const emitInitiativeAddEncounterWave = (
  campaignId,
  encounterIdsOrOptions = [],
  optionsOrCallback = {},
  maybeCallback
) => {
  const {
    encounterIds,
    rollMode,
    npcInitiativeMode,
    callback,
  } = normalizeEncounterInitiativeArgs(
    encounterIdsOrOptions,
    optionsOrCallback,
    maybeCallback
  );

  return emit(
    'initiative:addEncounterWave',
    {
      campaignId,
      encounterIds,
      rollMode,
      npcInitiativeMode,
    },
    callback
  );
};

export const emitInitiativeSet = (
  campaignId,
  combatantId,
  val,
  callback
) =>
  emit(
    'initiative:set',
    {
      campaignId,
      combatantId,
      value: val,
    },
    callback
  );

export const emitInitiativeRoll = (
  campaignId,
  combatantId,
  modifier = null,
  callback
) =>
  emit(
    'initiative:roll',
    {
      campaignId,
      combatantId,
      modifier,
    },
    callback
  );

export const emitInitiativeRollMissing = (
  campaignId,
  callback
) =>
  emit(
    'initiative:rollAll',
    {
      campaignId,
      includePlayers: false,
    },
    callback
  );

export const emitInitiativeRollAll = (
  campaignId,
  callback
) =>
  emitInitiativeRollMissing(
    campaignId,
    callback
  );

export const emitInitiativeNext = (
  campaignId,
  callback
) =>
  emit(
    'initiative:next',
    {
      campaignId,
    },
    callback
  );

export const emitInitiativeSkip = (
  campaignId,
  callback
) =>
  emit(
    'initiative:skip',
    {
      campaignId,
    },
    callback
  );

export const emitInitiativeAdd = (
  campaignId,
  combatant,
  callback
) =>
  emit(
    'initiative:add',
    {
      campaignId,
      combatant,
    },
    callback
  );

export const emitInitiativeRemove = (
  campaignId,
  combatantId,
  callback
) =>
  emit(
    'initiative:remove',
    {
      campaignId,
      combatantId,
    },
    callback
  );

export const emitInitiativeEnd = (
  campaignId,
  callback
) =>
  emit(
    'initiative:end',
    {
      campaignId,
    },
    callback
  );

export const emitInitiativeSync = (
  campaignId,
  callback
) =>
  emit(
    'initiative:sync',
    {
      campaignId,
    },
    callback
  );


// ── Efectos ───────────────────────────────────────────────────
export const emitConditionAdd = (campaignId, tokenId, condition) => emit('effect:condition:add', { campaignId, tokenId, condition });
export const emitConditionRemove = (campaignId, tokenId, condition) => emit('effect:condition:remove', { campaignId, tokenId, condition });
export const emitAudioPlay = (campaignId, url, volume, loop) => emit('effect:audio:play', { campaignId, url, volume, loop });
export const emitAudioStop = (campaignId) => emit('effect:audio:stop', { campaignId });
export const emitVisualEffect = (campaignId, type, col, row, radius) => emit('effect:visual:trigger', { campaignId, type, col, row, radius });
