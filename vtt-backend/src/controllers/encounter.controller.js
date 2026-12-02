// ── src/controllers/encounter.controller.js ───────────────────
const Encounter = require('../models/Encounter');
const Token     = require('../models/Token');

const cleanString = (value) => String(value ?? '').trim();

exports.listEncounters = async (req, res, next) => {
  try {
    const { campaignId } = req.params;
    const { mapId } = req.query;

    const filter = { campaignId };

    if (mapId) {
      filter.mapId = mapId;
    }

    const encounters = await Encounter.find(filter)
      .sort({ createdAt: -1 })
      .lean();

    res.json({ ok: true, encounters });
  } catch (err) {
    next(err);
  }
};

exports.createEncounter = async (req, res, next) => {
  try {
    const { campaignId } = req.params;

    const name = cleanString(req.body.name);
    const mapId = req.body.mapId;

    if (!name) {
      return res.status(400).json({
        ok: false,
        error: 'El nombre del encuentro es obligatorio.',
      });
    }

    if (!mapId) {
      return res.status(400).json({
        ok: false,
        error: 'mapId es obligatorio.',
      });
    }

    const encounter = await Encounter.create({
      campaignId,
      mapId,
      name,
      description: cleanString(req.body.description),
      visible: Boolean(req.body.visible ?? false),
      regionId: req.body.regionId || null,
      triggerId: req.body.triggerId || null,
      initiativeEnabled: Boolean(req.body.initiativeEnabled ?? false),
      createdBy: req.user?._id ?? null,
    });

    res.status(201).json({ ok: true, encounter });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        ok: false,
        error: 'Ya existe un encuentro con ese nombre en este mapa.',
      });
    }

    next(err);
  }
};

exports.updateEncounter = async (req, res, next) => {
  try {
    const { campaignId, encounterId } = req.params;

    const patch = {};

    if ('name' in req.body) patch.name = cleanString(req.body.name);
    if ('description' in req.body) patch.description = cleanString(req.body.description);
    if ('visible' in req.body) patch.visible = Boolean(req.body.visible);
    if ('regionId' in req.body) patch.regionId = req.body.regionId || null;
    if ('triggerId' in req.body) patch.triggerId = req.body.triggerId || null;
    if ('initiativeEnabled' in req.body) {
      patch.initiativeEnabled = Boolean(req.body.initiativeEnabled);
    }

    if ('name' in patch && !patch.name) {
      return res.status(400).json({
        ok: false,
        error: 'El nombre del encuentro no puede estar vacío.',
      });
    }

    const encounter = await Encounter.findOneAndUpdate(
      { _id: encounterId, campaignId },
      patch,
      { new: true }
    );

    if (!encounter) {
      return res.status(404).json({
        ok: false,
        error: 'Encuentro no encontrado.',
      });
    }

    // E.1.6 — sincronizar Encounter.visible con Token.isVisible
    if ('visible' in req.body) {
      await Token.updateMany(
        {
          campaignId,
          mapId: encounter.mapId,
          isPlayerToken: false,
          ownerId: null,
          characterId: null,
          $or: [
            { encounterId: encounter._id },
            { visibilityGroup: encounter.name },
          ],
        },
        {
          $set: {
            isVisible: encounter.visible,
            encounterId: encounter._id,
            visibilityGroup: encounter.name,
          },
        }
      );
    }

    res.json({ ok: true, encounter });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        ok: false,
        error: 'Ya existe un encuentro con ese nombre en este mapa.',
      });
    }

    next(err);
  }
};

exports.deleteEncounter = async (req, res, next) => {
  try {
    const { campaignId, encounterId } = req.params;

    const encounter = await Encounter.findOneAndDelete({
      _id: encounterId,
      campaignId,
    });

    if (!encounter) {
      return res.status(404).json({
        ok: false,
        error: 'Encuentro no encontrado.',
      });
    }

    await Token.updateMany(
      {
        campaignId,
        mapId: encounter.mapId,
        $or: [
          { encounterId: encounter._id },
          { visibilityGroup: encounter.name },
        ],
      },
      {
        $set: {
          encounterId: null,
          visibilityGroup: null,
        },
      }
    );

    res.json({ ok: true, deletedId: encounterId });
  } catch (err) {
    next(err);
  }
};