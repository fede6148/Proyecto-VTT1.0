// ── scripts/migrations/migrate-staticlights-to-lights.js ───────
//
// MIGRACIÓN: staticLights (col/row) → lights (x/y píxeles mundo)
//
// USO:
//   node scripts/migrations/migrate-staticlights-to-lights.js
//   node scripts/migrations/migrate-staticlights-to-lights.js --dry-run
//   node scripts/migrations/migrate-staticlights-to-lights.js --campaign=<id>
//
// OPCIONES:
//   --dry-run       Muestra qué haría sin escribir nada en DB.
//   --campaign=ID   Solo migra mapas de esa campaña.
//   --force         Migra aunque el mapa ya tenga lights[] no vacío.
//
// REVERSIÓN:
//   Los staticLights originales NO se borran — quedan en el campo
//   `staticLights` del documento. Para revertir, simplemente vaciá
//   el array `lights` del mapa afectado.
//
// ──────────────────────────────────────────────────────────────
'use strict';

require('dotenv').config(); // Carga MONGO_URI desde .env

const mongoose = require('mongoose');

// ─── Conexión ──────────────────────────────────────────────────
const MONGO_URI = process.env.MONGO_URI || process.env.DATABASE_URL;
if (!MONGO_URI) {
  console.error('[ERROR] MONGO_URI no está definida en .env');
  process.exit(1);
}

// ─── Args ──────────────────────────────────────────────────────
const args       = process.argv.slice(2);
const DRY_RUN    = args.includes('--dry-run');
const FORCE      = args.includes('--force');
const campaignArg = args.find(a => a.startsWith('--campaign='));
const CAMPAIGN_ID = campaignArg ? campaignArg.split('=')[1] : null;

// ─── Schema mínimo para la migración ──────────────────────────
// No importamos el modelo completo para evitar dependencias de
// módulos que pueden no estar disponibles en el contexto del script.
const lightStaticSchema = new mongoose.Schema({
  col:       Number,
  row:       Number,
  radius:    Number,
  color:     { type: String, default: '#ffa040' },
  intensity: { type: Number, default: 1.0 },
}, { _id: false });

const MapSchema = new mongoose.Schema({
  campaignId:   { type: mongoose.Schema.Types.ObjectId },
  name:         String,
  cols:         { type: Number, default: 30 },
  rows:         { type: Number, default: 20 },
  cellSize:     { type: Number, default: 64 },
  staticLights: [lightStaticSchema],
  lights:       { type: Array, default: [] },
}, { strict: false, timestamps: true });

const Map = mongoose.model('Map', MapSchema);

// ─── Helpers ──────────────────────────────────────────────────
const newId = () =>
  `light_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

/**
 * Convierte una staticLight a una light dinámica.
 *
 * staticLight = { col, row, radius, color, intensity }
 *
 * Coordenadas mundo:
 *   x = col * cellSize + cellSize / 2   (centro de la celda)
 *   y = row * cellSize + cellSize / 2
 *
 * El radio en staticLights estaba en celdas (ej: 3 = 3 celdas).
 * Si el radio es pequeño (≤ 20) se asume que está en celdas y se
 * convierte a píxeles. Si es mayor, se asume que ya está en píxeles.
 */
const convertLight = (sl, cellSize) => {
  const cs = cellSize || 64;
  const x  = (sl.col || 0) * cs + cs / 2;
  const y  = (sl.row || 0) * cs + cs / 2;

  // Heurística de radio: si <= 20 asumimos celdas, si > 20 píxeles
  const radiusRaw  = sl.radius || 3;
  const radiusPx   = radiusRaw <= 20
    ? Math.round(radiusRaw * cs)
    : radiusRaw;

  // Inferir preset de animación según color
  const color = (sl.color || '#ffa040').toLowerCase();
  let animation = { type: 'none', speed: 0.5, amplitude: 0.2 };

  if (color.includes('ffa') || color.includes('ff8') || color.includes('orange')) {
    animation = { type: 'flicker', speed: 0.6, amplitude: 0.15 }; // antorcha
  } else if (color.includes('fff') || color.includes('white') || color.includes('ffc')) {
    animation = { type: 'none', speed: 0.5, amplitude: 0.2 }; // vela/luna
  } else if (color.includes('a78') || color.includes('purple') || color.includes('violet')) {
    animation = { type: 'pulse', speed: 0.5, amplitude: 0.2 }; // magia
  }

  return {
    id:          newId(),
    type:        'point',
    x,
    y,
    radius:      Math.max(20, Math.min(500, radiusPx)),
    intensity:   Math.max(0.1, Math.min(1, sl.intensity || 0.85)),
    color:       sl.color || '#ffa040',
    falloff:     'quadratic',
    angle:       0,
    spread:      60,
    temperature: 2800,
    animation,
    gmOnly:      false,
  };
};

// ─── Migración principal ───────────────────────────────────────
async function run() {
  console.log('\n════════════════════════════════════════════════════');
  console.log('  MIGRACIÓN: staticLights → lights dinámicas');
  if (DRY_RUN)    console.log('  MODO: DRY RUN — no se escribirá nada');
  if (FORCE)      console.log('  MODO: FORCE — migra aunque ya tenga lights[]');
  if (CAMPAIGN_ID) console.log(`  FILTRO: campaña ${CAMPAIGN_ID}`);
  console.log('════════════════════════════════════════════════════\n');

  await mongoose.connect(MONGO_URI);
  console.log('[DB] Conectado\n');

  // ── Construir filtro ────────────────────────────────────────
  const filter = {
    'staticLights.0': { $exists: true }, // al menos un staticLight
  };
  if (CAMPAIGN_ID) filter.campaignId = new mongoose.Types.ObjectId(CAMPAIGN_ID);
  if (!FORCE)      filter.lights     = { $size: 0 }; // sin lights nuevas ya

  const maps = await Map.find(filter).lean();

  if (maps.length === 0) {
    console.log('[INFO] No se encontraron mapas para migrar.');
    console.log('       (usá --force para migrar mapas que ya tienen lights[])');
    await mongoose.disconnect();
    return;
  }

  console.log(`[INFO] ${maps.length} mapa(s) encontrado(s) para migrar\n`);

  let totalConverted = 0;
  let totalMaps      = 0;
  const errors       = [];

  for (const map of maps) {
    const cs          = map.cellSize || 64;
    const staticLights = map.staticLights || [];

    if (staticLights.length === 0) continue;

    const newLights = staticLights.map(sl => convertLight(sl, cs));

    console.log(`  📍 ${map.name} (${map._id})`);
    console.log(`     campaña:     ${map.campaignId}`);
    console.log(`     cellSize:    ${cs}px`);
    console.log(`     staticLights: ${staticLights.length} → lights: ${newLights.length}`);

    // Mostrar detalle de conversión
    staticLights.forEach((sl, i) => {
      const nl = newLights[i];
      console.log(`       [${i}] col=${sl.col} row=${sl.row} r=${sl.radius} → x=${nl.x} y=${nl.y} r=${nl.radius}px`);
    });

    if (!DRY_RUN) {
      try {
        await Map.updateOne(
          { _id: map._id },
          { $set: { lights: newLights } }
          // staticLights NO se borra — queda como respaldo
        );
        console.log(`     ✓ Guardado\n`);
        totalConverted += newLights.length;
        totalMaps++;
      } catch (err) {
        console.error(`     ✗ ERROR: ${err.message}\n`);
        errors.push({ mapId: map._id, name: map.name, error: err.message });
      }
    } else {
      console.log(`     ○ (dry-run — no guardado)\n`);
      totalConverted += newLights.length;
      totalMaps++;
    }
  }

  // ── Resumen ─────────────────────────────────────────────────
  console.log('════════════════════════════════════════════════════');
  console.log(`  RESUMEN${DRY_RUN ? ' (DRY RUN)' : ''}`);
  console.log(`  Mapas procesados:  ${totalMaps}`);
  console.log(`  Luces convertidas: ${totalConverted}`);
  if (errors.length > 0) {
    console.log(`  Errores:           ${errors.length}`);
    errors.forEach(e => console.log(`    - ${e.name}: ${e.error}`));
  }
  console.log('════════════════════════════════════════════════════\n');

  if (DRY_RUN) {
    console.log('[INFO] Para aplicar los cambios, corré sin --dry-run\n');
  }

  await mongoose.disconnect();
  console.log('[DB] Desconectado');
}

run().catch(err => {
  console.error('[FATAL]', err);
  mongoose.disconnect();
  process.exit(1);
});
