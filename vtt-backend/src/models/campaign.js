// ── src/models/Campaign.js ─────────────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

const MemberSchema = new Schema({
  userId:   { type: Schema.Types.ObjectId, ref: 'User', required: true },
  username: { type: String, required: true },
  role:     { type: String, enum: ['owner', 'gm', 'player'], default: 'player' },
  joinedAt: { type: Date, default: Date.now },
}, { _id: false });

const CampaignSchema = new Schema({
  name:        { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  coverUrl:    { type: String, default: null },   // imagen de portada
  system:      { type: String, default: 'dnd5e' }, // 'dnd5e','pf2e','coc','custom'

  members:     [MemberSchema],

  // Código de invitación (6 chars, regenerable por el owner)
  inviteCode:  { type: String, unique: true, sparse: true },

  isArchived:  { type: Boolean, default: false },

  // Sesiones registradas
  sessions: [{
    date:    { type: Date },
    summary: { type: String, default: '' },
    xpAwarded: { type: Number, default: 0 },
  }],

  // Configuración de la mesa
  settings: {
    allowPlayerMapControl: { type: Boolean, default: false },
    diceInPublic:          { type: Boolean, default: true  },
    maxPlayers:            { type: Number,  default: 6     },

    // Mapa público que ven los jugadores. Separado del mapa activo del GM.
    // Si está vacío, se usa como fallback el mapa isActive.
    playerMapId:           { type: Schema.Types.ObjectId, ref: 'Map', default: null },
  },
}, { timestamps: true });

module.exports =
  mongoose.models.Campaign ||
  mongoose.model('Campaign', CampaignSchema);




