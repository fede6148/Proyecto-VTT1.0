// ── src/models/CreatureTemplate.js ────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

const hpSchema = new Schema(
  {
    current: { type: Number, default: 0 },
    max:     { type: Number, default: 0 },
  },
  { _id: false }
);

const creatureTemplateSchema = new Schema(
  {
    campaignId: {
      type: Schema.Types.ObjectId,
      ref: 'Campaign',
      required: true,
      index: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
      index: true,
    },

    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 2000,
    },

    category: {
      type: String,
      default: 'creature',
      trim: true,
      maxlength: 60,
      index: true,
    },

    tags: [{
      type: String,
      trim: true,
      maxlength: 40,
    }],

    imageUrl: {
      type: String,
      default: '',
      trim: true,
    },

    sizeInCells: {
      type: Number,
      default: 1,
      min: 1,
      max: 6,
    },

    visionRadius: {
      type: Number,
      default: 6,
      min: 0,
      max: 120,
    },

    hp: {
      type: hpSchema,
      default: () => ({ current: 10, max: 10 }),
    },

    stats: {
      type: Schema.Types.Mixed,
      default: {},
    },

    source: {
      type: String,
      default: 'custom',
      trim: true,
      maxlength: 80,
    },

    isArchived: {
      type: Boolean,
      default: false,
      index: true,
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

creatureTemplateSchema.index(
  { campaignId: 1, name: 1 },
  { unique: true }
);

creatureTemplateSchema.index({
  campaignId: 1,
  category: 1,
  name: 1,
});

module.exports =
  mongoose.models.CreatureTemplate ||
  mongoose.model('CreatureTemplate', creatureTemplateSchema);
