// ── src/models/User.js ─────────────────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

const UserSchema = new Schema({
  username:  { type: String, required: true, unique: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true },

  // select: false → nunca se devuelve en queries normales
  password:         { type: String, required: true, select: false },
  refreshTokenHash: { type: String, default: null,  select: false },

  role:      { type: String, enum: ['player', 'gm', 'admin'], default: 'player' },
  avatarUrl: { type: String, default: null },
  lastLogin: { type: Date,   default: null },
}, { timestamps: true });

module.exports =
  mongoose.models.User ||
  mongoose.model('User', UserSchema);
