// ── src/models/InitiativeCombat.js ────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

const initiativePoolEntrySchema = new Schema(
  {
    id: {
      type: String,
      required: true,
      index: true,
    },

    tokenId: {
      type: Schema.Types.ObjectId,
      ref: 'Token',
      default: null,
      index: true,
    },

    characterId: {
      type: Schema.Types.ObjectId,
      ref: 'Character',
      default: null,
      index: true,
    },

    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    encounterId: {
      type: Schema.Types.ObjectId,
      ref: 'Encounter',
      default: null,
      index: true,
    },

    encounterName: {
      type: String,
      default: null,
    },

    groupKey: {
      type: String,
      default: null,
      index: true,
    },

    groupName: {
      type: String,
      default: null,
    },

    wave: {
      type: Number,
      default: 1,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    imageUrl: {
      type: String,
      default: null,
    },

    isPlayer: {
      type: Boolean,
      default: false,
      index: true,
    },

    initiativeBonus: {
      type: Number,
      default: 0,
    },

    initiative: {
      type: Number,
      default: null,
    },

    initiativeRoll: {
      type: Schema.Types.Mixed,
      default: null,
    },

    hp: {
      current: { type: Number, default: 0 },
      max:     { type: Number, default: 0 },
      temp:    { type: Number, default: 0 },
    },

    conditions: {
      type: [String],
      default: [],
    },

    skipped: {
      type: Boolean,
      default: false,
    },

    hasActed: {
      type: Boolean,
      default: false,
    },
  },
  {
    _id: false,
  }
);

const encounterGroupSchema = new Schema(
  {
    id: {
      type: String,
      required: true,
    },

    name: {
      type: String,
      required: true,
    },

    mapId: {
      type: String,
      default: null,
    },

    wave: {
      type: Number,
      default: 1,
    },
  },
  {
    _id: false,
  }
);

const initiativeCombatSchema = new Schema(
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
      default: null,
      index: true,
    },

    active: {
      type: Boolean,
      default: true,
      index: true,
    },

    round: {
      type: Number,
      default: 1,
    },

    currentIdx: {
      type: Number,
      default: 0,
    },

    source: {
      type: String,
      enum: ['manual', 'encounter'],
      default: 'encounter',
    },

    rollMode: {
      type: String,
      enum: ['manual', 'auto'],
      default: 'manual',
    },

    npcInitiativeMode: {
      type: String,
      enum: ['group', 'individual'],
      default: 'group',
    },

    waveCount: {
      type: Number,
      default: 1,
    },

    encounterIds: {
      type: [Schema.Types.ObjectId],
      default: [],
      index: true,
    },

    encounterGroups: {
      type: [encounterGroupSchema],
      default: [],
    },

    initPoolPlayers: {
      type: [initiativePoolEntrySchema],
      default: [],
    },

    initPoolNPC: {
      type: [initiativePoolEntrySchema],
      default: [],
    },

    turnOrder: {
      type: [String],
      default: [],
    },

    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    endedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

initiativeCombatSchema.index(
  { campaignId: 1, active: 1 }
);

module.exports =
  mongoose.models.InitiativeCombat ||
  mongoose.model('InitiativeCombat', initiativeCombatSchema);
