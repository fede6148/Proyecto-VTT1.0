// ── src/models/Asset.js ────────────────────────────────────────
const mongoose = require('mongoose');
const { Schema } = mongoose;

const AssetSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
  uploaderId: { type: Schema.Types.ObjectId, ref: 'User',     required: true },

  filename:    { type: String, required: true },
  originalName:{ type: String, required: true },
  mimeType:    { type: String, required: true },
  sizeBytes:   { type: Number, required: true },

  // Dónde vive el archivo
  storageKey:  { type: String, required: true }, // ruta en S3 o disco local
  url:         { type: String, required: true }, // URL pública o firmada

  // Categoría para filtrar en la biblioteca
  type: {
    type: String,
    enum: ['map', 'token', 'handout', 'audio', 'other'],
    default: 'other',
  },

  tags: [String],
}, { timestamps: true });

AssetSchema.index({ campaignId: 1, type: 1 });

module.exports =
  mongoose.models.Asset ||
  mongoose.model('Asset', AssetSchema);

