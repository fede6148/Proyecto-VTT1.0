// ── src/models/ChatMessage.js ──────────────────────────────────
const { Schema, model } = require('mongoose');

const ChatMessageSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
  senderId:   { type: Schema.Types.ObjectId, ref: 'User',     required: true },
  senderName: { type: String, required: true },    // guardado para historial

  /**
   * Tipos de mensaje:
   *   ic        → In-Character: el personaje habla (/say, /me)
   *   ooc       → Out-of-Character: el jugador habla fuera del rol
   *   whisper   → privado entre dos usuarios
   *   system    → evento automático (tirada de dado, fin de turno, etc.)
   *   emote     → acción narrativa del personaje (/me)
   */
  type: {
    type:    String,
    enum:    ['ic', 'ooc', 'whisper', 'system', 'emote'],
    default: 'ooc',
  },

  content:   { type: String, required: true, maxlength: 2000 },

  // Para mensajes IC o emotes, el personaje que habla
  characterId:   { type: Schema.Types.ObjectId, ref: 'Character', default: null },
  characterName: { type: String, default: null },

  // Para whispers
  recipientId:   { type: Schema.Types.ObjectId, ref: 'User', default: null },
  recipientName: { type: String, default: null },

  // Para mensajes de tipo 'system' (resultado de tirada, etc.)
  metadata: { type: Schema.Types.Mixed, default: null },

  isDeleted: { type: Boolean, default: false },  // soft delete por el GM
}, { timestamps: true });

// Índice para paginación eficiente
ChatMessageSchema.index({ campaignId: 1, createdAt: -1 });

module.exports = model('ChatMessage', ChatMessageSchema);

