// ── src/models/Encounter.js ───────────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

const encounterSchema = new Schema(
  {
    campaignId: {
      type: Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
      index: true,
    },

    mapId: {
      type: Schema.Types.ObjectId,
      ref: 'Map',
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000,
    },

    visible: {
      type: Boolean,
      default: false,
      index: true,
    },

    regionId: {
      type: String,
      default: null,
      index: true,
    },

    triggerId: {
      type: String,
      default: null,
      index: true,
    },

    initiativeEnabled: {
      type: Boolean,
      default: false,
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

encounterSchema.index(
  { campaignId: 1, mapId: 1, name: 1 },
  { unique: true }
);

module.exports = mongoose.model('Encounter', encounterSchema);