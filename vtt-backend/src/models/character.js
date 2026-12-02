// ── src/models/Character.js ────────────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

/**
 * Hoja de personaje genérica compatible con D&D 5e / Pathfinder / sistemas d20.
 * Los campos del sistema de reglas (stats, skills, etc.) viven en `sheet`,
 * que es un objeto libre (Mixed) para no acoplar el modelo a un sistema concreto.
 * Los datos estructurales (campaña, dueño, imagen) son campos de primer nivel.
 */

const CharacterSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
  ownerId:    { type: Schema.Types.ObjectId, ref: 'User',     required: true },

  name:       { type: String, required: true, trim: true },
  avatarUrl:  { type: String, default: null },
  isPrivate:  { type: Boolean, default: false }, // oculto a otros jugadores

  // Datos básicos visibles en el token del mapa
  hp: {
    current: { type: Number, default: 0 },
    max:     { type: Number, default: 0 },
    temp:    { type: Number, default: 0 },
  },
  armorClass:   { type: Number, default: 10 },
  initiative:   { type: Number, default: 0 },
  speed:        { type: Number, default: 30 },
  conditions:   [{ type: String }],  // 'poisoned', 'prone', etc.

  /**
   * sheet: todo el sistema de reglas.
   * Flexible por diseño — cada grupo puede usar D&D, PF2e, CoC, etc.
   *
   * Ejemplo para D&D 5e:
   * {
   *   class: 'Ranger', level: 5, race: 'Wood Elf',
   *   abilities: { str:10, dex:18, con:14, int:12, wis:16, cha:8 },
   *   savingThrows: { str:false, dex:true, ... },
   *   skills: { acrobatics: true, perception: true, ... },
   *   proficiencyBonus: 3,
   *   spells: [...],
   *   equipment: [...],
   *   features: [...],
   *   notes: '...'
   * }
   */
  sheet: { type: Schema.Types.Mixed, default: {} },

  // Historial de tiradas y eventos ligados al personaje
  log: [{
    timestamp: { type: Date, default: Date.now },
    event:     String,   // 'level_up', 'item_added', 'hp_changed', etc.
    data:      Schema.Types.Mixed,
  }],

}, { timestamps: true });

module.exports =
  mongoose.models.Character ||
  mongoose.model('Character', CharacterSchema);


