// ── src/controllers/character.controller.js ───────────────────
const Character         = require('../models/character');
const permissionService = require('../services/permission.service');

const OWNER_POPULATE = {
  path: 'ownerId',
  select: 'username email avatarUrl role',
};

const sameId = (a, b) => String(a ?? '') === String(b ?? '');
const populateOwner = (query) => query.populate(OWNER_POPULATE);

const resolveOwnerIdForWrite = async (req, campaignId, requestedOwnerId) => {
  const isGM = await permissionService.isGMOf(req.user.id, campaignId);

  // Jugadores siempre crean/editan para sí mismos.
  if (!isGM) return req.user.id;

  // GM puede asignar owner explícitamente; si no, queda como dueño el GM.
  return requestedOwnerId || req.user.id;
};

// ─── Crear personaje ──────────────────────────────────────────
exports.create = async (req, res) => {
  const { campaignId } = req.params;
  const {
    name,
    avatarUrl,
    hp,
    armorClass,
    speed,
    sheet,
    isPrivate,
    ownerId,
  } = req.body;

  const isMember = await permissionService.isMember(req.user.id, campaignId);
  if (!isMember) {
    return res.status(403).json({ error: 'Not a member of this campaign' });
  }

  const finalOwnerId = await resolveOwnerIdForWrite(req, campaignId, ownerId);

  const created = await Character.create({
    campaignId,
    ownerId: finalOwnerId,
    name,
    avatarUrl,
    hp,
    armorClass,
    speed,
    sheet: sheet ?? {},
    isPrivate: isPrivate ?? false,
  });

  const character = await populateOwner(
    Character.findById(created._id)
  ).lean();

  res.status(201).json({ character });
};

// ─── Listar personajes de una campaña ─────────────────────────
exports.list = async (req, res) => {
  const { campaignId } = req.params;

  const isMember = await permissionService.isMember(req.user.id, campaignId);
  if (!isMember) return res.status(403).json({ error: 'Not a member' });

  const isGM = await permissionService.isGMOf(req.user.id, campaignId);

  const filter = isGM
    ? { campaignId }
    : { campaignId, $or: [{ ownerId: req.user.id }, { isPrivate: false }] };

  const characters = await populateOwner(
    Character.find(filter).select('-sheet -log')
  ).lean();

  res.json({ characters });
};

// ─── Obtener personaje completo ───────────────────────────────
exports.getOne = async (req, res) => {
  const { campaignId, characterId } = req.params;

  const canView = await permissionService.canViewCharacter(
    req.user.id,
    campaignId,
    characterId
  );
  if (!canView) return res.status(403).json({ error: 'Access denied' });

  const character = await populateOwner(
    Character.findById(characterId)
  ).lean();

  if (!character) return res.status(404).json({ error: 'Character not found' });
  if (!sameId(character.campaignId, campaignId)) {
    return res.status(404).json({ error: 'Character not found' });
  }

  res.json({ character });
};

// ─── Actualizar hoja completa o parcial ───────────────────────
exports.update = async (req, res) => {
  const { campaignId, characterId } = req.params;

  const canEdit = await permissionService.canEditCharacter(
    req.user.id,
    campaignId,
    characterId
  );
  if (!canEdit) return res.status(403).json({ error: 'Access denied' });

  const isGM = await permissionService.isGMOf(req.user.id, campaignId);

  const {
    name,
    avatarUrl,
    hp,
    armorClass,
    speed,
    initiative,
    conditions,
    sheet,
    isPrivate,
    ownerId,
  } = req.body;

  const update = {};
  if (name       !== undefined) update.name       = name;
  if (avatarUrl  !== undefined) update.avatarUrl  = avatarUrl;
  if (hp         !== undefined) update.hp         = hp;
  if (armorClass !== undefined) update.armorClass = armorClass;
  if (speed      !== undefined) update.speed      = speed;
  if (initiative !== undefined) update.initiative = initiative;
  if (conditions !== undefined) update.conditions = conditions;
  if (isPrivate  !== undefined) update.isPrivate  = isPrivate;

  // Solo GM puede transferir ownership de personajes.
  if (isGM && ownerId !== undefined && ownerId) {
    update.ownerId = ownerId;
  }

  if (sheet !== undefined) {
    Object.entries(sheet).forEach(([key, val]) => {
      update[`sheet.${key}`] = val;
    });
  }

  const character = await populateOwner(
    Character.findByIdAndUpdate(
      characterId,
      { $set: update },
      { new: true, runValidators: true }
    )
  ).lean();

  res.json({ character });
};

// ─── Registrar evento en el log ───────────────────────────────
exports.addLog = async (req, res) => {
  const { campaignId, characterId } = req.params;
  const { event, data } = req.body;

  const canEdit = await permissionService.canEditCharacter(
    req.user.id,
    campaignId,
    characterId
  );
  if (!canEdit) return res.status(403).json({ error: 'Access denied' });

  const character = await Character.findByIdAndUpdate(
    characterId,
    { $push: { log: { event, data, timestamp: new Date() } } },
    { new: true, select: 'log' }
  );

  res.json({ log: character.log.at(-1) });
};

// ─── Eliminar ─────────────────────────────────────────────────
exports.remove = async (req, res) => {
  const { campaignId, characterId } = req.params;

  const canEdit = await permissionService.canEditCharacter(
    req.user.id,
    campaignId,
    characterId
  );
  if (!canEdit) return res.status(403).json({ error: 'Access denied' });

  await Character.findByIdAndDelete(characterId);
  res.json({ message: 'Character deleted' });
};
