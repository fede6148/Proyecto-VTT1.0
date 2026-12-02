// ── src/models/Token.js ────────────────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

const TokenSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
  mapId:      { type: Schema.Types.ObjectId, ref: 'Map',      required: true },

  characterId: { type: Schema.Types.ObjectId, ref: 'Character', default: null },

  // null = token sin dueño directo, controlado sólo por GM
  ownerId: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    default: null,
    index: true,
  },

  name:     { type: String, required: true },
  imageUrl: { type: String },

  col: { type: Number, required: true, default: 0 },
  row: { type: Number, required: true, default: 0 },

  sizeInCells:  { type: Number, default: 1 },

  // Legacy: radio en celdas. Se mantiene para tokens existentes.
  visionRadius: { type: Number, default: 6 },

  // Nuevo estándar: visión en pies, de 5 en 5.
  // Ejemplo D&D: 30 ft = 6 celdas si gridFeet = 5.
  visionRangeFeet: { type: Number, default: 30 },

  // Permite desactivar visión individual sin borrar el radio configurado.
  visionEnabled: { type: Boolean, default: true },

  // true = PJ / token que aporta visión al jugador
  // false = NPC, monstruo, enemigo, objeto, criatura GM
  isPlayerToken: { type: Boolean, default: false },

  // true = los jugadores pueden verlo si entra en su fog visible
  // false = sólo GM lo ve
  isVisible: { type: Boolean, default: true, index: true },

  // null = token visible para todos los jugadores
  // string = token visible sólo para jugadores en el mismo grupo de visión
  visibilityGroup: {
    type: String,
    default: null,
    index: true,
  },

  // null = token no asociado a ningún encuentro
  // ObjectId = token asociado a un encuentro específico, sólo visible para jugadores que pueden ver ese encuentro
  encounterId: {
  type: Schema.Types.ObjectId,
  ref: 'Encounter',
  default: null,
  index: true,
},

  hp: {
    current: { type: Number, default: 0 },
    max:     { type: Number, default: 0 },
  },

  conditions: [{ type: String }],

  stats: {
    type: Schema.Types.Mixed,
    default: {},
  },
}, {
  timestamps: true,
});

module.exports =
  mongoose.models.Token ||
  mongoose.model('Token', TokenSchema);