// ── src/models/Map.js ──────────────────────────────────────────
const { Schema, model } = require('mongoose');

// ─── Wall ─────────────────────────────────────────────────────
// Segmento de línea en coordenadas píxeles-mundo.
// blocksVision y blocksMovement permiten paredes "mágicas" a futuro.
const WallSchema = new Schema({
  id:              { type: String, required: true },
  x1:              { type: Number, required: true },
  y1:              { type: Number, required: true },
  x2:              { type: Number, required: true },
  y2:              { type: Number, required: true },
  blocksVision:    { type: Boolean, default: true },
  blocksMovement:  { type: Boolean, default: true },
}, { _id: false });

// ─── Opening ──────────────────────────────────────────────────
// Apertura paramétrica sobre una pared existente.
//
// t1/t2: posición sobre la pared padre (0 = inicio, 1 = fin).
//   Ejemplo: t1=0.3, t2=0.5 → apertura en el 30%-50% de la pared.
//
// Esto garantiza que si la pared se mueve/extiende, la apertura
// sigue pegada y mantiene su longitud proporcional.
//
// Tabla de comportamiento:
//   type      | blocksVision | blocksMovement
//   wall      | true         | true
//   door(cerr)| true         | true
//   door(abi) | false        | false
//   window    | false        | true
const OpeningSchema = new Schema({
  id:             { type: String, required: true },
  wallId:         { type: String, required: true },  // ref a Wall.id
  t1:             { type: Number, required: true, min: 0, max: 1 },
  t2:             { type: Number, required: true, min: 0, max: 1 },
  type:           { type: String, enum: ['door', 'window'], default: 'door' },
  open:           { type: Boolean, default: false },
  locked:         { type: Boolean, default: false },
  // blocksVision / blocksMovement se derivan del tipo + estado en runtime.
  // Se guardan para overrides futuros (puertas mágicas, etc.)
  blocksVision:   { type: Boolean, default: null },
  blocksMovement: { type: Boolean, default: null },
}, { _id: false });

// ─── Drawing ──────────────────────────────────────────────────
const DrawingSchema = new Schema({
  id:     { type: String, required: true },
  type:   { type: String, enum: ['line', 'rect', 'circle', 'freehand'], default: 'line' },
  points: [Number],
  color:  { type: String, default: '#ff0000' },
  width:  { type: Number, default: 2 },
}, { _id: false });


// ─── Light ─────────────────────────────────────────────────────
// Luces dinámicas persistidas por mapa. Mantener id propio permite
// sincronizar por socket sin depender del _id interno de subdocumentos.
const LightSchema = new Schema({
  id:        { type: String, required: true },
  type:      { type: String, enum: ['point', 'cone', 'ambient'], default: 'point' },
  x:         { type: Number, default: 0 },
  y:         { type: Number, default: 0 },
  col:       { type: Number, default: null },
  row:       { type: Number, default: null },
  radius:    { type: Number, default: 320 },
  angle:     { type: Number, default: 0 },
  arc:       { type: Number, default: 90 },
  color:     { type: String, default: '#ffa040' },
  intensity: { type: Number, default: 0.85 },
  gmOnly:    { type: Boolean, default: false },
  enabled:   { type: Boolean, default: true },
}, { _id: false });

// ─── Map ──────────────────────────────────────────────────────
const MapSchema = new Schema({
  campaignId: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true },
  name:       { type: String, required: true },

  cols:     { type: Number, required: true, default: 30 },
  rows:     { type: Number, required: true, default: 20 },
  cellSize: { type: Number, default: 64 },

  imageUrl:     { type: String },
  imageOffsetX: { type: Number, default: 0 },
  imageOffsetY: { type: Number, default: 0 },

  // Punto de llegada por defecto para transferencia visual de jugadores.
  // Se guarda también en settings.spawn por compatibilidad con UI/importaciones.
  spawnCol: { type: Number, default: null },
  spawnRow: { type: Number, default: null },

  obstacles: { type: Buffer, default: null },
  fogGrid:   { type: Buffer, default: null },

  // Geometría de visión y colisión
  walls:    { type: [WallSchema],    default: [] },
  openings: { type: [OpeningSchema], default: [] },

  drawings: { type: [DrawingSchema], default: [] },

  settings: {
    darkness:    { type: Number,  default: 0 },
    globalLight: { type: Boolean, default: false },

    // Escala narrativa del mapa. Por defecto D&D: 1 celda = 5 pies.
    gridFeet:    { type: Number,  default: 5 },

    gridColor:   { type: String,  default: '#ffffff33' },
    gridEnabled: { type: Boolean, default: true },
    spawn: {
      col: { type: Number, default: null },
      row: { type: Number, default: null },
    },
  },

  layers: [{ name: String, visible: Boolean, imageUrl: String }],

  // Legacy: se mantiene para mapas viejos/importaciones.
  staticLights: [{
    col:       Number,
    row:       Number,
    radius:    Number,
    color:     { type: String, default: '#ffa040' },
    intensity: { type: Number, default: 1.0 },
  }],

  // Fuente actual para iluminación dinámica.
  lights: { type: [LightSchema], default: [] },

  isActive: { type: Boolean, default: false },
}, { timestamps: true });

MapSchema.pre('save', function (next) {
  const size = this.cols * this.rows;
  if (!this.obstacles) this.obstacles = Buffer.alloc(size, 0);
  if (!this.fogGrid)   this.fogGrid   = Buffer.alloc(size, 0);
  next();
});

module.exports = model('Map', MapSchema);
