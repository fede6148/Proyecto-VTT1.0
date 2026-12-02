// ── src/controllers/compendium.controller.js ──────────────────
const CreatureTemplate = require('../models/CreatureTemplate');
const Token            = require('../models/Token');
const Encounter        = require('../models/Encounter');

const cleanString = (value) => String(value ?? '').trim();

const normalizeTags = (tags) => {
  if (!Array.isArray(tags)) return [];

  return tags
    .map((tag) => cleanString(tag).toLowerCase())
    .filter(Boolean)
    .slice(0, 20);
};

const escapeRegex = (value) =>
  cleanString(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildTemplatePayload = (body, userId = null) => {
  const payload = {};

  if ('name' in body) payload.name = cleanString(body.name);
  if ('description' in body) payload.description = cleanString(body.description);
  if ('category' in body) payload.category = cleanString(body.category) || 'creature';
  if ('imageUrl' in body) payload.imageUrl = cleanString(body.imageUrl);
  if ('source' in body) payload.source = cleanString(body.source) || 'custom';
  if ('tags' in body) payload.tags = normalizeTags(body.tags);

  if ('sizeInCells' in body) {
    payload.sizeInCells = Number.parseInt(body.sizeInCells, 10) || 1;
  }

  if ('visionRadius' in body) {
    payload.visionRadius = Number.parseInt(body.visionRadius, 10) || 0;
  }

  if ('hp' in body && body.hp && typeof body.hp === 'object') {
    payload.hp = {
      current: Number.parseInt(body.hp.current, 10) || 0,
      max:     Number.parseInt(body.hp.max, 10) || 0,
    };
  }

  if ('stats' in body && body.stats && typeof body.stats === 'object') {
    payload.stats = body.stats;
  }

  if ('isArchived' in body) {
    payload.isArchived = Boolean(body.isArchived);
  }

  if (userId) {
    payload.createdBy = userId;
  }

  return payload;
};

exports.listCreatures = async (req, res, next) => {
  try {
    const { campaignId } = req.params;
    const { q, category, tag, includeArchived } = req.query;

    const filter = { campaignId };

    if (!includeArchived || includeArchived === 'false') {
      filter.isArchived = false;
    }

    if (category) {
      filter.category = cleanString(category);
    }

    if (tag) {
      filter.tags = cleanString(tag).toLowerCase();
    }

    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');

      filter.$or = [
        { name: rx },
        { description: rx },
        { category: rx },
        { tags: rx },
      ];
    }

    const creatures = await CreatureTemplate.find(filter)
      .sort({ name: 1, createdAt: -1 })
      .lean();

    res.json({ ok: true, creatures });
  } catch (err) {
    next(err);
  }
};

exports.createCreature = async (req, res, next) => {
  try {
    const { campaignId } = req.params;

    const payload = buildTemplatePayload(
      req.body,
      req.user?._id ?? req.user?.id ?? null
    );

    if (!payload.name) {
      return res.status(400).json({
        ok: false,
        error: 'El nombre de la criatura es obligatorio.',
      });
    }

    const creature = await CreatureTemplate.create({
      ...payload,
      campaignId,
    });

    res.status(201).json({ ok: true, creature });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        ok: false,
        error: 'Ya existe una criatura con ese nombre en esta campaña.',
      });
    }

    next(err);
  }
};

exports.updateCreature = async (req, res, next) => {
  try {
    const { campaignId, creatureId } = req.params;

    const patch = buildTemplatePayload(req.body);

    if ('name' in patch && !patch.name) {
      return res.status(400).json({
        ok: false,
        error: 'El nombre de la criatura no puede estar vacío.',
      });
    }

    const creature = await CreatureTemplate.findOneAndUpdate(
      { _id: creatureId, campaignId },
      { $set: patch },
      { new: true, runValidators: true }
    ).lean();

    if (!creature) {
      return res.status(404).json({
        ok: false,
        error: 'Criatura no encontrada.',
      });
    }

    res.json({ ok: true, creature });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        ok: false,
        error: 'Ya existe una criatura con ese nombre en esta campaña.',
      });
    }

    next(err);
  }
};

exports.deleteCreature = async (req, res, next) => {
  try {
    const { campaignId, creatureId } = req.params;

    const creature = await CreatureTemplate.findOneAndDelete({
      _id: creatureId,
      campaignId,
    }).lean();

    if (!creature) {
      return res.status(404).json({
        ok: false,
        error: 'Criatura no encontrada.',
      });
    }

    res.json({ ok: true, deletedId: creatureId });
  } catch (err) {
    next(err);
  }
};

exports.spawnCreature = async (req, res, next) => {
  try {
    const { campaignId, creatureId } = req.params;

    const {
      mapId,
      col = 0,
      row = 0,
      encounterId = null,
      visible = true,
      name,
    } = req.body;

    if (!mapId) {
      return res.status(400).json({
        ok: false,
        error: 'mapId es obligatorio.',
      });
    }

    const creature = await CreatureTemplate.findOne({
      _id: creatureId,
      campaignId,
      isArchived: { $ne: true },
    }).lean();

    if (!creature) {
      return res.status(404).json({
        ok: false,
        error: 'Criatura no encontrada.',
      });
    }

    let encounter = null;

    if (encounterId) {
      encounter = await Encounter.findOne({
        _id: encounterId,
        campaignId,
        mapId,
      }).lean();

      if (!encounter) {
        return res.status(404).json({
          ok: false,
          error: 'Encuentro no encontrado para este mapa.',
        });
      }
    }

    const token = await Token.create({
      campaignId,
      mapId,

      characterId: null,
      ownerId: null,

      name: cleanString(name) || creature.name,
      imageUrl: creature.imageUrl || '',

      col: Number.parseInt(col, 10) || 0,
      row: Number.parseInt(row, 10) || 0,

      sizeInCells: creature.sizeInCells ?? 1,
      visionRadius: creature.visionRadius ?? 0,

      isPlayerToken: false,
      isVisible: encounter ? Boolean(encounter.visible) : Boolean(visible),

      visibilityGroup: encounter ? encounter.name : null,
      encounterId: encounter ? encounter._id : null,

      hp: {
        current: creature.hp?.current ?? creature.hp?.max ?? 0,
        max: creature.hp?.max ?? creature.hp?.current ?? 0,
      },

      conditions: [],
      stats: {
        ...(creature.stats ?? {}),
        creatureTemplateId: creature._id,
        creatureCategory: creature.category,
        creatureTags: creature.tags ?? [],
      },
    });

    res.status(201).json({
      ok: true,
      token,
      creature,
      encounter,
    });
  } catch (err) {
    next(err);
  }
};
