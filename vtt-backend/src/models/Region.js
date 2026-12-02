// ── src/models/Region.js ───────────────────────────────────────
'use strict';

const { Schema, model } = require('mongoose');

// ─── Condition (árbol AND/OR) ─────────────────────────────────
// Evaluación recursiva: cada nodo es leaf o compound.
//
// Leaf:
//   { type: 'token_role',    value: 'player'|'gm'|'any' }
//   { type: 'token_type',    value: 'pc'|'npc'|'any' }
//   { type: 'token_id',      value: '<tokenId>' }
//   { type: 'campaign_var',  key: '<varName>',  value: <any> }
//   { type: 'always' }
//
// Compound:
//   { operator: 'AND'|'OR', rules: [ Condition, … ] }
const ConditionSchema = new Schema({
  operator: { type: String, enum: ['AND', 'OR'] },
  rules:    { type: Array, default: undefined },  // [ ConditionSchema ] recursivo
  type:     { type: String, enum: ['token_role', 'token_type', 'token_id', 'campaign_var', 'always'] },
  key:      String,    // para campaign_var
  value:    Schema.Types.Mixed,
}, { _id: false });

// ─── Action ───────────────────────────────────────────────────
// type define qué parámetros son relevantes.
const ActionSchema = new Schema({
  id:       { type: String, required: true },
  priority: { type: Number, default: 0 },        // menor = primero
  type: {
    type: String,
    enum: [
      'show_note',       // popup de texto para jugadores
      'gm_note',         // nota privada en panel del GM
      'reveal_fog',      // revelar área de niebla
      'hide_fog',        // ocultar área de niebla
      'change_light',    // activar/modificar/eliminar una luz
      'play_sound',      // sonido de ambiente (URL)
      'tp_token',        // teletransportar token (mismo mapa)
      'tp_party',        // teletransportar todos los tokens jugador
      'change_map',      // cambiar de mapa (carga nueva escena)
      'set_var',         // setear variable de campaña
      'roll_table',      // tirar tabla aleatoria → mensaje en chat
      'chat_message',    // mensaje en chat (del GM o sistema)
      'open_door',       // abrir apertura por id
      'close_door',      // cerrar apertura por id
      'encounter_activate',
      'encounter_hide',
    ],
    required: true,
  },

  // ── show_note / gm_note / chat_message ──
  text:    String,   // markdown
  gmOnly:  Boolean,

  // ── reveal_fog / hide_fog ──
  fogRect: {          // área a revelar/ocultar en coords mundo
    x: Number, y: Number, w: Number, h: Number,
  },

  // ── change_light ──
  lightId:     String,
  lightAction: { type: String, enum: ['enable', 'disable', 'toggle', 'update'] },
  lightChanges: Schema.Types.Mixed,   // parcial de LightSchema

  // ── play_sound ──
  soundUrl:    String,
  soundVolume: { type: Number, default: 1.0 },
  soundLoop:   { type: Boolean, default: false },

  // ── tp_token / tp_party ──
  destination: {
    x: Number, y: Number,
    mapId: String,   // si es change_map, el mapa destino
  },
  tokenId: String,   // tp_token: qué token mover (null = token que disparó)

  // ── set_var ──
  varKey:   String,
  varValue: Schema.Types.Mixed,

  // ── roll_table ──
  tableId: String,

  // ── open_door / close_door ──
  openingId: String,

  encounterName: String, // para encounter_activate / encounter_hide
}, { _id: false });

// ─── Cooldown ─────────────────────────────────────────────────
const CooldownSchema = new Schema({
  type:  { type: String, enum: ['per_token', 'per_region', 'global'], default: 'per_token' },
  ms:    { type: Number, default: 3000 },
}, { _id: false });

// ─── Trigger ─────────────────────────────────────────────────
const TriggerSchema = new Schema({
  id:      { type: String, required: true },
  enabled: { type: Boolean, default: true },

  event: {
    type: String,
    enum: ['enter', 'exit', 'while_inside'],
    required: true,
  },

  // Intervalo para while_inside (ms entre ejecuciones)
  whileInsideInterval: { type: Number, default: 3000 },

  condition:  { type: ConditionSchema, default: () => ({ type: 'always' }) },
  actions:    { type: [ActionSchema],  default: [] },

  executionPolicy: {
    type: String,
    enum: ['always', 'once_per_campaign', 'once_per_player', 'once_per_token', 'on_cooldown'],
    default: 'always',
  },
  cooldown: { type: CooldownSchema, default: null },

  // Historial de ejecuciones para respetar executionPolicy
  // { tokenId?, playerId?, executedAt }
  executionLog: [{
    tokenId:    String,
    playerId:   String,
    executedAt: { type: Date, default: Date.now },
  }],
}, { _id: false });

// ─── Region ───────────────────────────────────────────────────
const RegionSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
  mapId:      { type: Schema.Types.ObjectId, ref: 'Map',      required: true },

  name:        { type: String, required: true, default: 'Nueva región' },
  description: { type: String, default: '' },

  // ── Geometría ──
  shape: { type: String, enum: ['rect', 'polygon'], required: true },

  // Para shape = 'rect' (coords mundo, px)
  rect: {
    x: Number, y: Number,
    w: Number, h: Number,
  },

  // Para shape = 'polygon' (array de vértices en coords mundo)
  polygon: [{ x: Number, y: Number }],

  // ── Visual ──
  color:   { type: String, default: '#7c3aed' },   // hex
  opacity: { type: Number, default: 0.25, min: 0, max: 1 },
  visible: { type: Boolean, default: true },        // visible para jugadores
  gmOnly:  { type: Boolean, default: false },       // solo visible para GM

  // ── Triggers inline (propios de esta región) ──
  triggers: { type: [TriggerSchema], default: [] },

  // ── Triggers reutilizables (referencia a GlobalTrigger) ──
  globalTriggerIds: [{ type: Schema.Types.ObjectId, ref: 'GlobalTrigger' }],

  active: { type: Boolean, default: true },
}, { timestamps: true });

// ─── GlobalTrigger (triggers reutilizables entre regiones) ────
// Un GM puede crear un trigger "Daño por lava" y asignarlo a
// todas las zonas de lava del mapa sin duplicar la definición.
const GlobalTriggerSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
  name:        { type: String, required: true },
  description: { type: String, default: '' },
  trigger:     { type: TriggerSchema, required: true },
}, { timestamps: true });

module.exports = {
  Region:       model('Region',       RegionSchema),
  GlobalTrigger: model('GlobalTrigger', GlobalTriggerSchema),
};
