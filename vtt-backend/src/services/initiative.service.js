// ── src/services/initiative.service.js ────────────────────────
const diceService       = require('./dice.service');
const Campaign          = require('../models/Campaign');
const Token             = require('../models/token');
const Encounter         = require('../models/Encounter');
const InitiativeCombat  = require('../models/InitiativeCombat');

const roomFor = (campaignId) => `campaign:${campaignId}`;

const toId = (value) => {
  if (value === null || value === undefined) return '';

  if (typeof value === 'string') return value;

  if (typeof value === 'number') return String(value);

  if (value.$oid) return String(value.$oid);

  if (typeof value.toHexString === 'function') {
    return value.toHexString();
  }

  if (value._id) return toId(value._id);

  // ObjectId.id puede ser Buffer. Sólo lo usamos si ya es string.
  if (typeof value.id === 'string') {
    return value.id;
  }

  if (typeof value.toString === 'function') {
    const str = value.toString();

    if (str && str !== '[object Object]') {
      return str;
    }
  }

  return '';
};

const toPlainEntry = (entry = {}) => {
  if (!entry) return {};

  if (typeof entry.toObject === 'function') {
    return entry.toObject({
      virtuals: false,
      depopulate: false,
    });
  }

  if (entry._doc && typeof entry._doc === 'object') {
    return entry._doc;
  }

  return entry;
};

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

const getEntryId = (entry = {}) => {
  const plain = toPlainEntry(entry);

  const fromId = toId(plain.id);

  if (fromId) return fromId;

  const fromTokenId = toId(plain.tokenId);

  if (fromTokenId) return fromTokenId;

  const fromMongoId = toId(plain._id);

  if (fromMongoId) return fromMongoId;

  return '';
};

const getNestedNumber = (obj, paths = []) => {
  for (const path of paths) {
    const value = path
      .split('.')
      .reduce((acc, key) => acc?.[key], obj);

    const n = Number(value);

    if (Number.isFinite(n)) {
      return n;
    }
  }

  return null;
};

const abilityModifier = (score) => {
  if (score === null || score === undefined || score === '') {
    return 0;
  }

  const n = Number(score);

  if (!Number.isFinite(n)) return 0;

  return Math.floor((n - 10) / 2);
};

const getDexScore = (stats = {}) => {
  return getNestedNumber(stats, [
    'dex',
    'dexterity',
    'DEX',
    'Dex',
    'abilities.dex',
    'abilities.dex.value',
    'abilities.dex.score',
    'abilities.dexterity',
    'abilities.dexterity.value',
    'abilities.dexterity.score',
    'attributes.dex',
    'attributes.dex.value',
    'attributes.dex.score',
  ]);
};

const getInitiativeBonus = (token = {}) => {
  const stats = token.stats ?? {};

  const explicit = getNestedNumber(stats, [
    'initiativeBonus',
    'initiative',
    'init',
    'bonus.initiative',
    'bonuses.initiative',
    'attributes.initiative',
    'attributes.initiative.value',
  ]);

  if (explicit !== null) return explicit;

  const dex = getDexScore(stats);

  if (dex === null || dex === undefined) {
    return 0;
  }

  return abilityModifier(dex);
};

const isCampaignGM = async (userId, campaignId) => {
  const campaign = await Campaign.findById(campaignId, 'members').lean();

  if (!campaign) return false;

  const member = campaign.members.find(m =>
    sameId(m.userId, userId)
  );

  return Boolean(member && ['owner', 'gm'].includes(member.role));
};

const normalizeEncounterIds = (encounterIds) => {
  if (Array.isArray(encounterIds)) {
    return encounterIds
      .map(toId)
      .filter(Boolean);
  }

  const id = toId(encounterIds);

  return id ? [id] : [];
};

const isDeadEntry = (entry = {}) => {
  const plain = toPlainEntry(entry);
  const hp = plain.hp ?? {};
  const current = Number(hp.current ?? 0);
  const max = Number(hp.max ?? 0);
  const conditions = plain.conditions ?? [];

  if (conditions.includes('dead')) return true;

  return max > 0 && current <= 0;
};

const withRuntimeFlags = (entry = {}) => {
  const plain = toPlainEntry(entry);
  const id = getEntryId(plain);

  return {
    ...plain,
    ...(id && { id }),
    skipped: isDeadEntry(plain),
  };
};

const hasInitiative = (entry = {}) => {
  const plain = toPlainEntry(entry);

  return (
    plain.initiative !== null &&
    plain.initiative !== undefined
  );
};

const sortCombatants = (list = []) => {
  return [...list]
    .map(withRuntimeFlags)
    .sort((a, b) => {
      const ai = hasInitiative(a) ? Number(a.initiative) : -999;
      const bi = hasInitiative(b) ? Number(b.initiative) : -999;

      if (bi !== ai) return bi - ai;

      if (a.isPlayer !== b.isPlayer) return a.isPlayer ? -1 : 1;

      return String(a.name ?? '').localeCompare(String(b.name ?? ''));
    });
};

const getAllPoolEntries = (combat = {}) => ([
  ...(combat.initPoolPlayers ?? []),
  ...(combat.initPoolNPC ?? []),
]);

const getPlainPools = (combat = {}) => ({
  initPoolPlayers: (combat.initPoolPlayers ?? []).map(entry => ({
    ...toPlainEntry(entry),
  })),
  initPoolNPC: (combat.initPoolNPC ?? []).map(entry => ({
    ...toPlainEntry(entry),
  })),
});

const setHasActedInPools = (pools, combatantId, value = true) => {
  const id = toId(combatantId);

  if (!id) return pools;

  const apply = (entry = {}) => {
    const entryId = getEntryId(entry);

    if (entryId !== id) return entry;

    return {
      ...entry,
      hasActed: Boolean(value),
    };
  };

  return {
    initPoolPlayers: (pools.initPoolPlayers ?? []).map(apply),
    initPoolNPC: (pools.initPoolNPC ?? []).map(apply),
  };
};

const resetHasActedInPools = (pools) => ({
  initPoolPlayers: (pools.initPoolPlayers ?? []).map(entry => ({
    ...entry,
    hasActed: false,
  })),
  initPoolNPC: (pools.initPoolNPC ?? []).map(entry => ({
    ...entry,
    hasActed: false,
  })),
});

const removeEntryFromPools = (pools, combatantId) => {
  const id = toId(combatantId);

  const keep = (entry = {}) => {
    const entryId = getEntryId(entry);
    const tokenId = toId(toPlainEntry(entry).tokenId);

    return entryId !== id && tokenId !== id;
  };

  return {
    initPoolPlayers: (pools.initPoolPlayers ?? []).filter(keep),
    initPoolNPC: (pools.initPoolNPC ?? []).filter(keep),
  };
};

const getFirstAliveIndexFromOrder = (order = [], byId = new Map()) => {
  for (let i = 0; i < order.length; i += 1) {
    const entry = byId.get(order[i]);

    if (entry && !isDeadEntry(entry)) {
      return i;
    }
  }

  return 0;
};

const getOrderedCombatants = (combat = {}) => {
  return sortCombatants(getAllPoolEntries(combat))
    .map(entry => ({
      id: getEntryId(entry),
      entry,
    }))
    .filter(item => Boolean(item.id));
};

const rebuildTurnOrder = (combat, preferredCurrentId = null) => {
  const ordered = getOrderedCombatants(combat);

  combat.turnOrder = ordered.map(item => item.id);

  if (preferredCurrentId) {
    const preferredId = toId(preferredCurrentId);
    const idx = combat.turnOrder.findIndex(id => id === preferredId);

    if (idx >= 0) {
      combat.currentIdx = idx;
    } else if (combat.currentIdx >= combat.turnOrder.length) {
      combat.currentIdx = 0;
    }
  } else if (combat.currentIdx >= combat.turnOrder.length) {
    combat.currentIdx = 0;
  }

  if (typeof combat.markModified === 'function') {
    combat.markModified('turnOrder');
  }

  return combat;
};

const asClientState = (combat) => {
  if (!combat) return null;

  const raw = typeof combat.toObject === 'function'
    ? combat.toObject()
    : combat;

  const byId = new Map(
    getAllPoolEntries(raw)
      .map(entry => [
        getEntryId(entry),
        withRuntimeFlags(entry),
      ])
      .filter(([id]) => Boolean(id))
  );

  const fallbackOrder = getOrderedCombatants(raw)
    .map(item => item.id);

  const order = raw.turnOrder?.length
    ? raw.turnOrder.map(toId).filter(Boolean)
    : fallbackOrder;

  const combatants = order
    .map(id => byId.get(id))
    .filter(Boolean);

  return {
    id: toId(raw._id),
    campaignId: toId(raw.campaignId),
    mapId: toId(raw.mapId),
    active: Boolean(raw.active),
    round: raw.round ?? 1,
    currentIdx: raw.currentIdx ?? 0,
    source: raw.source ?? 'encounter',
    rollMode: raw.rollMode ?? 'manual',
    npcInitiativeMode: raw.npcInitiativeMode ?? 'group',
    waveCount: raw.waveCount ?? 1,
    encounterIds: (raw.encounterIds ?? []).map(toId),
    encounterGroups: raw.encounterGroups ?? [],
    initPoolPlayers: (raw.initPoolPlayers ?? []).map(withRuntimeFlags),
    initPoolNPC: (raw.initPoolNPC ?? []).map(withRuntimeFlags),
    turnOrder: order,
    combatants,
  };
};

const emitInitiativeState = (io, campaignId, combat) => {
  const state = asClientState(combat);

  if (!state) return null;

  io.to(roomFor(campaignId)).emit('initiative:state', state);

  return state;
};

const emitInitiativeEnded = (io, campaignId) => {
  io.to(roomFor(campaignId)).emit('initiative:ended');
};

const findActiveCombat = async (campaignId) => {
  return InitiativeCombat.findOne({
    campaignId,
    active: true,
  }).sort({ updatedAt: -1, createdAt: -1 });
};

const loadEncounters = async ({ campaignId, encounterIds }) => {
  const ids = normalizeEncounterIds(encounterIds);

  if (!ids.length) {
    return {
      encounters: [],
      validIds: [],
      mapIds: [],
      encounterGroups: [],
      encountersById: {},
    };
  }

  const encounters = await Encounter.find({
    _id: { $in: ids },
    campaignId,
  }).lean();

  const validIds = encounters.map(encounter => toId(encounter._id));
  const mapIds = [
    ...new Set(
      encounters
        .map(encounter => toId(encounter.mapId))
        .filter(Boolean)
    ),
  ];

  const encounterGroups = encounters.map(encounter => ({
    id: toId(encounter._id),
    name: encounter.name,
    mapId: toId(encounter.mapId),
  }));

  const encountersById = Object.fromEntries(
    encounters.map(encounter => [
      toId(encounter._id),
      encounter,
    ])
  );

  return {
    encounters,
    validIds,
    mapIds,
    encounterGroups,
    encountersById,
  };
};

const rollInitiative = (bonus = 0) => {
  const mod = Number(bonus ?? 0);
  const result = diceService.roll(`1d20${mod >= 0 ? '+' : ''}${mod}`);

  return {
    initiative: result.total,
    initiativeRoll: result.rolls,
  };
};

const buildPoolEntryFromToken = ({
  token,
  encounter = null,
  wave = 1,
  isPlayer = false,
  initiative = null,
  initiativeRoll = null,
  groupKey = null,
  groupName = null,
}) => {
  const initiativeBonus = getInitiativeBonus(token);

  return withRuntimeFlags({
    id: toId(token._id),
    tokenId: token._id,
    characterId: token.characterId ?? null,
    ownerId: token.ownerId ?? null,
    encounterId: token.encounterId ?? null,
    encounterName: encounter?.name ?? token.visibilityGroup ?? null,
    groupKey,
    groupName,
    wave,
    name: token.name,
    imageUrl: token.imageUrl ?? null,
    isPlayer,
    initiativeBonus,
    initiative,
    initiativeRoll,
    hp: token.hp ?? { current: 0, max: 0 },
    conditions: token.conditions ?? [],
    hasActed: false,
  });
};

const buildNpcPool = ({
  tokens = [],
  encountersById = {},
  wave = 1,
  rollMode = 'manual',
  npcInitiativeMode = 'group',
}) => {
  const groupRolls = new Map();

  return tokens.map(token => {
    const encounterId = toId(token.encounterId);
    const encounter = encountersById[encounterId] ?? null;
    const initiativeBonus = getInitiativeBonus(token);

    let initiative = null;
    let initiativeRoll = null;

    const groupKey = npcInitiativeMode === 'group'
      ? (encounterId || toId(token.visibilityGroup) || toId(token._id))
      : toId(token._id);

    const groupName = npcInitiativeMode === 'group'
      ? (encounter?.name ?? token.visibilityGroup ?? token.name)
      : token.name;

    if (rollMode === 'auto') {
      if (npcInitiativeMode === 'group') {
        if (!groupRolls.has(groupKey)) {
          groupRolls.set(groupKey, rollInitiative(initiativeBonus));
        }

        const rolled = groupRolls.get(groupKey);

        initiative = rolled.initiative;
        initiativeRoll = rolled.initiativeRoll;
      } else {
        const rolled = rollInitiative(initiativeBonus);

        initiative = rolled.initiative;
        initiativeRoll = rolled.initiativeRoll;
      }
    }

    return buildPoolEntryFromToken({
      token,
      encounter,
      wave,
      isPlayer: false,
      initiative,
      initiativeRoll,
      groupKey,
      groupName,
    });
  });
};

const buildPlayerPoolForMaps = async ({
  campaignId,
  mapIds = [],
}) => {
  if (!mapIds.length) return [];

  const tokens = await Token.find({
    campaignId,
    mapId: { $in: mapIds },
    isPlayerToken: true,
  })
    .sort({ name: 1, createdAt: 1 })
    .lean();

  return tokens.map(token =>
    buildPoolEntryFromToken({
      token,
      isPlayer: true,
      wave: 1,
    })
  );
};

const markEncountersInitiative = async (
  campaignId,
  encounterIds = [],
  enabled = true
) => {
  const ids = normalizeEncounterIds(encounterIds);

  if (!ids.length) return;

  await Encounter.updateMany(
    {
      _id: { $in: ids },
      campaignId,
    },
    {
      $set: {
        initiativeEnabled: enabled,
      },
    }
  );
};

const setPreviousCombatsInactive = async (campaignId) => {
  await InitiativeCombat.updateMany(
    {
      campaignId,
      active: true,
    },
    {
      $set: {
        active: false,
        endedAt: new Date(),
      },
    }
  );
};

const startFromEncounters = async ({
  campaignId,
  encounterIds = [],
  rollMode = 'manual',
  npcInitiativeMode = 'group',
  createdBy = null,
}) => {
  const payload = await loadEncounters({
    campaignId,
    encounterIds,
  });

  if (!payload.validIds.length) {
    throw new Error('No se encontraron encuentros válidos.');
  }

  const npcTokens = await Token.find({
    campaignId,
    encounterId: { $in: payload.validIds },
    isPlayerToken: false,
  })
    .sort({ name: 1, createdAt: 1 })
    .lean();

  if (npcTokens.length === 0) {
    throw new Error('Los encuentros seleccionados no tienen tokens NPC.');
  }

  const playerPool = await buildPlayerPoolForMaps({
    campaignId,
    mapIds: payload.mapIds,
  });

  const npcPool = buildNpcPool({
    tokens: npcTokens,
    encountersById: payload.encountersById,
    wave: 1,
    rollMode,
    npcInitiativeMode,
  });

  await setPreviousCombatsInactive(campaignId);
  await markEncountersInitiative(campaignId, payload.validIds, true);

  const combat = new InitiativeCombat({
    campaignId,
    mapId: payload.mapIds[0] || null,
    active: true,
    round: 1,
    currentIdx: 0,
    source: 'encounter',
    rollMode,
    npcInitiativeMode,
    waveCount: 1,
    encounterIds: payload.validIds,
    encounterGroups: payload.encounterGroups.map(group => ({
      ...group,
      wave: 1,
    })),
    initPoolPlayers: playerPool,
    initPoolNPC: npcPool,
    createdBy,
  });

  rebuildTurnOrder(combat);

  combat.markModified('initPoolPlayers');
  combat.markModified('initPoolNPC');
  combat.markModified('turnOrder');

  await combat.save();

  return combat;
};

const addEncounterWave = async ({
  campaignId,
  encounterIds = [],
  rollMode = 'manual',
  npcInitiativeMode = 'group',
}) => {
  let combat = await findActiveCombat(campaignId);

  if (!combat) {
    return startFromEncounters({
      campaignId,
      encounterIds,
      rollMode,
      npcInitiativeMode,
    });
  }

  const currentId = combat.turnOrder?.[combat.currentIdx] ?? null;
  const nextWave = (combat.waveCount ?? 1) + 1;

  const payload = await loadEncounters({
    campaignId,
    encounterIds,
  });

  if (!payload.validIds.length) {
    throw new Error('No se encontraron encuentros válidos para la oleada.');
  }

  const npcTokens = await Token.find({
    campaignId,
    encounterId: { $in: payload.validIds },
    isPlayerToken: false,
  })
    .sort({ name: 1, createdAt: 1 })
    .lean();

  const existingIds = new Set(
    (combat.initPoolNPC ?? []).map(getEntryId).filter(Boolean)
  );

  const newNpcTokens = npcTokens.filter(token =>
    !existingIds.has(toId(token._id))
  );

  if (!newNpcTokens.length) {
    throw new Error('Los tokens de esa oleada ya están en la iniciativa.');
  }

  const newNpcEntries = buildNpcPool({
    tokens: newNpcTokens,
    encountersById: payload.encountersById,
    wave: nextWave,
    rollMode,
    npcInitiativeMode,
  }).map(entry => ({
    ...entry,
    hasActed: true,
  }));

  combat.initPoolNPC.push(...newNpcEntries);

  const existingEncounterIds = new Set(
    (combat.encounterIds ?? []).map(toId)
  );

  payload.validIds.forEach(id => {
    if (!existingEncounterIds.has(toId(id))) {
      combat.encounterIds.push(id);
    }
  });

  const existingGroups = new Set(
    (combat.encounterGroups ?? []).map(group => group.id)
  );

  payload.encounterGroups.forEach(group => {
    if (!existingGroups.has(group.id)) {
      combat.encounterGroups.push({
        ...group,
        wave: nextWave,
      });
    }
  });

  combat.rollMode = rollMode;
  combat.npcInitiativeMode = npcInitiativeMode;
  combat.waveCount = nextWave;

  rebuildTurnOrder(combat, currentId);

  combat.markModified('initPoolNPC');
  combat.markModified('encounterIds');
  combat.markModified('encounterGroups');
  combat.markModified('turnOrder');

  await combat.save();
  await markEncountersInitiative(campaignId, payload.validIds, true);

  return combat;
};

const findEntryLocation = (combat, combatantId) => {
  const id = toId(combatantId);

  const playerIdx = (combat.initPoolPlayers ?? [])
    .findIndex(entry =>
      getEntryId(entry) === id ||
      toId(toPlainEntry(entry).tokenId) === id
    );

  if (playerIdx >= 0) {
    return {
      pool: 'initPoolPlayers',
      idx: playerIdx,
      entry: combat.initPoolPlayers[playerIdx],
    };
  }

  const npcIdx = (combat.initPoolNPC ?? [])
    .findIndex(entry =>
      getEntryId(entry) === id ||
      toId(toPlainEntry(entry).tokenId) === id
    );

  if (npcIdx >= 0) {
    return {
      pool: 'initPoolNPC',
      idx: npcIdx,
      entry: combat.initPoolNPC[npcIdx],
    };
  }

  return null;
};

const canUserRollEntry = async ({
  userId,
  campaignId,
  entry,
}) => {
  if (await isCampaignGM(userId, campaignId)) return true;

  if (!entry?.isPlayer) return false;

  return sameId(entry.ownerId, userId);
};

const rollCombatant = async ({
  userId,
  campaignId,
  combatantId,
  modifier = null,
}) => {
  const combat = await findActiveCombat(campaignId);

  if (!combat) throw new Error('No active combat');

  const located = findEntryLocation(combat, combatantId);

  if (!located) throw new Error('Combatant not found');

  const allowed = await canUserRollEntry({
    userId,
    campaignId,
    entry: located.entry,
  });

  if (!allowed) {
    throw new Error('Not allowed');
  }

  const bonus = Number(
    modifier ??
    located.entry.initiativeBonus ??
    0
  );

  const rolled = rollInitiative(bonus);

  located.entry.initiative = rolled.initiative;
  located.entry.initiativeRoll = rolled.initiativeRoll;
  located.entry.initiativeBonus = bonus;

  combat.markModified(located.pool);

  rebuildTurnOrder(combat);

  const ordered = getOrderedCombatants(combat);
  const order = ordered.map(item => item.id);
  const byId = new Map(ordered.map(item => [item.id, item.entry]));

  // Si todavía estamos en ronda 1 y nadie actuó, la iniciativa debe arrancar
  // por el valor más alto vivo.
  const allEntries = getAllPoolEntries(combat).map(toPlainEntry);
  const someoneActed = allEntries.some(entry => Boolean(entry.hasActed));

  if ((combat.round ?? 1) === 1 && !someoneActed) {
    combat.currentIdx = getFirstAliveIndexFromOrder(order, byId);
  }

  combat.markModified('turnOrder');

  await combat.save();

  return combat;
};

const rollMissingNPC = async ({
  userId,
  campaignId,
  includePlayers = false,
}) => {
  if (!await isCampaignGM(userId, campaignId)) {
    throw new Error('GM only');
  }

  const combat = await findActiveCombat(campaignId);

  if (!combat) throw new Error('No active combat');

  combat.initPoolNPC = (combat.initPoolNPC ?? []).map(entry => {
    if (hasInitiative(entry)) return entry;

    const plain = toPlainEntry(entry);
    const rolled = rollInitiative(plain.initiativeBonus ?? 0);

    return {
      ...plain,
      initiative: rolled.initiative,
      initiativeRoll: rolled.initiativeRoll,
    };
  });

  if (includePlayers) {
    combat.initPoolPlayers = (combat.initPoolPlayers ?? []).map(entry => {
      if (hasInitiative(entry)) return entry;

      const plain = toPlainEntry(entry);
      const rolled = rollInitiative(plain.initiativeBonus ?? 0);

      return {
        ...plain,
        initiative: rolled.initiative,
        initiativeRoll: rolled.initiativeRoll,
      };
    });

    combat.markModified('initPoolPlayers');
  }

  combat.markModified('initPoolNPC');

  rebuildTurnOrder(combat);

  const ordered = getOrderedCombatants(combat);
  const order = ordered.map(item => item.id);
  const byId = new Map(ordered.map(item => [item.id, item.entry]));

  // Al tirar faltantes al inicio del combate, siempre arranca el mayor vivo.
  const allEntries = getAllPoolEntries(combat).map(toPlainEntry);
  const someoneActed = allEntries.some(entry => Boolean(entry.hasActed));

  if ((combat.round ?? 1) === 1 && !someoneActed) {
    combat.currentIdx = getFirstAliveIndexFromOrder(order, byId);
  }

  combat.markModified('turnOrder');

  await combat.save();

  return combat;
};

const setCombatantInitiative = async ({
  userId,
  campaignId,
  combatantId,
  value,
}) => {
  if (!await isCampaignGM(userId, campaignId)) {
    throw new Error('GM only');
  }

  const combat = await findActiveCombat(campaignId);

  if (!combat) throw new Error('No active combat');

  const located = findEntryLocation(combat, combatantId);

  if (!located) throw new Error('Combatant not found');

  located.entry.initiative = Number(value);
  located.entry.initiativeRoll = null;

  combat.markModified(located.pool);

  rebuildTurnOrder(combat);

  const ordered = getOrderedCombatants(combat);
  const order = ordered.map(item => item.id);
  const byId = new Map(ordered.map(item => [item.id, item.entry]));

  // Si todavía estamos al inicio del combate, editar iniciativa también
  // debe reposicionar el turno en el mayor vivo.
  const allEntries = getAllPoolEntries(combat).map(toPlainEntry);
  const someoneActed = allEntries.some(entry => Boolean(entry.hasActed));

  if ((combat.round ?? 1) === 1 && !someoneActed) {
    combat.currentIdx = getFirstAliveIndexFromOrder(order, byId);
  }

  combat.markModified('turnOrder');

  await combat.save();

  return combat;
};

const nextTurn = async ({
  userId,
  campaignId,
}) => {
  if (!await isCampaignGM(userId, campaignId)) {
    throw new Error('GM only');
  }

  const combat = await findActiveCombat(campaignId);

  if (!combat) throw new Error('No active combat');

  let ordered = getOrderedCombatants(combat);

  let order = (combat.turnOrder ?? [])
    .map(toId)
    .filter(Boolean);

  // Si por algún motivo el documento no tiene turnOrder persistido,
  // se reconstruye desde los pools.
  if (!order.length) {
    order = ordered.map(item => item.id);
  }

  if (!order.length) {
    return InitiativeCombat.findByIdAndUpdate(
      combat._id,
      {
        $set: {
          currentIdx: 0,
          turnOrder: [],
          initPoolPlayers: combat.initPoolPlayers ?? [],
          initPoolNPC: combat.initPoolNPC ?? [],
        },
      },
      {
        new: true,
      }
    );
  }

  let byId = new Map(
    ordered.map(item => [item.id, item.entry])
  );

  let startIdx = Number(combat.currentIdx ?? 0);

  if (!Number.isFinite(startIdx)) {
    startIdx = 0;
  }

  if (startIdx < 0 || startIdx >= order.length) {
    startIdx = 0;
  }

  const previousCurrentId = order[startIdx] ?? null;

  let pools = getPlainPools(combat);

  if (previousCurrentId) {
    pools = setHasActedInPools(pools, previousCurrentId, true);
  }

  let nextIdx = startIdx;
  let wrapped = false;

  for (let i = 0; i < order.length; i += 1) {
    nextIdx += 1;

    if (nextIdx >= order.length) {
      wrapped = true;

      // Nueva ronda:
      // 1. Resetear hasActed.
      // 2. Reordenar de mayor a menor con iniciativas actuales.
      // 3. Empezar por el primer combatiente vivo.
      pools = resetHasActedInPools(pools);

      const sortableCombat = {
        ...toPlainEntry(combat),
        initPoolPlayers: pools.initPoolPlayers,
        initPoolNPC: pools.initPoolNPC,
      };

      ordered = getOrderedCombatants(sortableCombat);
      order = ordered.map(item => item.id);
      byId = new Map(ordered.map(item => [item.id, item.entry]));

      nextIdx = getFirstAliveIndexFromOrder(order, byId);

      const nextRound = (combat.round ?? 1) + 1;

      return InitiativeCombat.findByIdAndUpdate(
        combat._id,
        {
          $set: {
            currentIdx: nextIdx,
            round: nextRound,
            turnOrder: order,
            initPoolPlayers: pools.initPoolPlayers,
            initPoolNPC: pools.initPoolNPC,
          },
        },
        {
          new: true,
        }
      );
    }

    const candidateId = order[nextIdx];
    const candidate = byId.get(candidateId);

    // Si el orden persistido tiene un ID viejo que ya no existe en pools,
    // se salta.
    if (!candidate) continue;

    if (!isDeadEntry(candidate)) {
      return InitiativeCombat.findByIdAndUpdate(
        combat._id,
        {
          $set: {
            currentIdx: nextIdx,
            round: combat.round ?? 1,
            turnOrder: order,
            initPoolPlayers: pools.initPoolPlayers,
            initPoolNPC: pools.initPoolNPC,
          },
        },
        {
          new: true,
        }
      );
    }
  }

  // Si todos están en HP 0/no disponibles, mantiene el turno actual.
  return InitiativeCombat.findByIdAndUpdate(
    combat._id,
    {
      $set: {
        currentIdx: startIdx,
        round: combat.round ?? 1,
        turnOrder: order,
        initPoolPlayers: pools.initPoolPlayers,
        initPoolNPC: pools.initPoolNPC,
      },
    },
    {
      new: true,
    }
  );
};

const addTokenToInitiative = async ({
  userId,
  campaignId,
  tokenId,
}) => {
  if (!await isCampaignGM(userId, campaignId)) {
    throw new Error('GM only');
  }

  const combat = await findActiveCombat(campaignId);

  if (!combat) throw new Error('No active combat');

  const token = await Token.findOne({
    _id: tokenId,
    campaignId,
  }).lean();

  if (!token) throw new Error('Token not found');

  const plainPools = getPlainPools(combat);

  const exists = getAllPoolEntries(plainPools)
    .some(entry =>
      sameId(getEntryId(entry), token._id) ||
      sameId(toPlainEntry(entry).tokenId, token._id)
    );

  if (exists) {
    return combat;
  }

  const entry = buildPoolEntryFromToken({
    token,
    isPlayer: Boolean(token.isPlayerToken),
    wave: combat.waveCount ?? 1,
  });

  if (token.isPlayerToken) {
    combat.initPoolPlayers.push(entry);
    combat.markModified('initPoolPlayers');
  } else {
    combat.initPoolNPC.push(entry);
    combat.markModified('initPoolNPC');
  }

  const currentId = combat.turnOrder?.[combat.currentIdx] ?? null;

  rebuildTurnOrder(combat, currentId);

  combat.markModified('turnOrder');

  await combat.save();

  return combat;
};

const removeCombatant = async ({
  userId,
  campaignId,
  combatantId,
}) => {
  if (!await isCampaignGM(userId, campaignId)) {
    throw new Error('GM only');
  }

  const combat = await findActiveCombat(campaignId);

  if (!combat) throw new Error('No active combat');

  const located = findEntryLocation(combat, combatantId);

  if (!located) throw new Error('Combatant not found');

  const currentId = combat.turnOrder?.[combat.currentIdx] ?? null;
  const removedId = getEntryId(located.entry);
  const removingCurrent = currentId && removedId && sameId(currentId, removedId);

  let pools = getPlainPools(combat);
  pools = removeEntryFromPools(pools, combatantId);

  const sortableCombat = {
    ...toPlainEntry(combat),
    initPoolPlayers: pools.initPoolPlayers,
    initPoolNPC: pools.initPoolNPC,
  };

  const ordered = getOrderedCombatants(sortableCombat);
  const order = ordered.map(item => item.id);
  const byId = new Map(ordered.map(item => [item.id, item.entry]));

  if (!order.length) {
    return InitiativeCombat.findByIdAndUpdate(
      combat._id,
      {
        $set: {
          active: false,
          endedAt: new Date(),
          currentIdx: 0,
          turnOrder: [],
          initPoolPlayers: [],
          initPoolNPC: [],
        },
      },
      {
        new: true,
      }
    );
  }

  let nextIdx = 0;

  if (!removingCurrent && currentId) {
    const preservedIdx = order.findIndex(id => sameId(id, currentId));

    if (preservedIdx >= 0) {
      nextIdx = preservedIdx;
    } else {
      nextIdx = getFirstAliveIndexFromOrder(order, byId);
    }
  } else {
    const previousIdx = Number(combat.currentIdx ?? 0);
    nextIdx = Math.min(previousIdx, order.length - 1);

    const candidate = byId.get(order[nextIdx]);

    if (!candidate || isDeadEntry(candidate)) {
      nextIdx = getFirstAliveIndexFromOrder(order, byId);
    }
  }

  return InitiativeCombat.findByIdAndUpdate(
    combat._id,
    {
      $set: {
        currentIdx: nextIdx,
        turnOrder: order,
        initPoolPlayers: pools.initPoolPlayers,
        initPoolNPC: pools.initPoolNPC,
      },
    },
    {
      new: true,
    }
  );
};

const skipTurn = async ({
  userId,
  campaignId,
}) => {
  return nextTurn({
    userId,
    campaignId,
  });
};

const endCombat = async ({
  userId,
  campaignId,
}) => {
  if (!await isCampaignGM(userId, campaignId)) {
    throw new Error('GM only');
  }

  const combat = await findActiveCombat(campaignId);

  if (!combat) return null;

  combat.active = false;
  combat.endedAt = new Date();

  await combat.save();
  await markEncountersInitiative(
    campaignId,
    combat.encounterIds ?? [],
    false
  );

  return combat;
};

const syncTokenHpToInitiative = async ({
  campaignId,
  token,
}) => {
  if (!token) return null;

  const combat = await findActiveCombat(campaignId);

  if (!combat) return null;

  const located = findEntryLocation(combat, token._id);

  if (!located) return null;

  located.entry.hp = token.hp ?? { current: 0, max: 0 };
  located.entry.conditions = token.conditions ?? [];
  located.entry.skipped = isDeadEntry(located.entry);

  combat.markModified(located.pool);

  await combat.save();

  return combat;
};

module.exports = {
  roomFor,
  toId,
  sameId,
  isCampaignGM,
  isDeadEntry,
  asClientState,
  emitInitiativeState,
  emitInitiativeEnded,
  findActiveCombat,
  startFromEncounters,
  addEncounterWave,
  rollCombatant,
  rollMissingNPC,
  setCombatantInitiative,
  nextTurn,
  skipTurn,
  addTokenToInitiative,
  removeCombatant,
  endCombat,
  syncTokenHpToInitiative,
};
