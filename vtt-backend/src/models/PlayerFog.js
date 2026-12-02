// ── src/models/PlayerFog.js ───────────────────────────────────

const mongoose = require('mongoose');

const playerFogSchema = new mongoose.Schema(
  {
    campaignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
      index: true,
    },

    mapId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Map',
      required: true,
      index: true,
    },

    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    cols: {
      type: Number,
      required: true,
      min: 1,
    },

    rows: {
      type: Number,
      required: true,
      min: 1,
    },

    // 0 = oculto
    // 1 = explorado
    // 2 = visible temporal
    //
    // IMPORTANTE:
    // En DB conviene guardar sólo memoria persistente:
    // 0 = oculto
    // 1 = explorado
    //
    // El estado 2 visible se calcula en runtime.
    grid: {
      type: [Number],
      required: true,
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Un jugador tiene una sola memoria de fog por mapa
playerFogSchema.index(
  {
    campaignId: 1,
    mapId: 1,
    ownerId: 1,
  },
  {
    unique: true,
  }
);

module.exports = mongoose.model('PlayerFog', playerFogSchema);