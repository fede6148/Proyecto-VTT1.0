// ── scripts/migrations/diagnose-lights.js ──────────────────────
//
// Diagnóstico del estado real de lights/staticLights en MongoDB.
// No modifica nada — solo lee y muestra.
//
// USO:
//   node scripts/migrations/diagnose-lights.js
//   node scripts/migrations/diagnose-lights.js --campaign=<id>
//
'use strict';

require('dotenv').config();
const mongoose = require('mongoose');

const MONGO_URI = process.env.MONGO_URI || process.env.DATABASE_URL;
if (!MONGO_URI) { console.error('MONGO_URI no definida'); process.exit(1); }

const args        = process.argv.slice(2);
const campaignArg = args.find(a => a.startsWith('--campaign='));
const CAMPAIGN_ID = campaignArg ? campaignArg.split('=')[1] : null;

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log('[DB] Conectado\n');

  const db     = mongoose.connection.db;
  const filter = CAMPAIGN_ID
    ? { campaignId: new mongoose.Types.ObjectId(CAMPAIGN_ID) }
    : {};

  // Usar la colección raw para ver los datos tal como están
  const maps = await db.collection('maps').find(filter, {
    projection: {
      name: 1, campaignId: 1, cellSize: 1,
      staticLights: 1, lights: 1,
    }
  }).toArray();

  console.log(`Total de mapas: ${maps.length}\n`);

  let hasStatic = 0, hasDynamic = 0, hasNeither = 0;

  for (const map of maps) {
    const sl = map.staticLights?.length ?? 0;
    const dl = map.lights?.length ?? 0;

    const flag = sl > 0 ? '⚠ staticLights' : dl > 0 ? '✓ lights' : '○ sin luces';
    console.log(`  ${flag.padEnd(20)} | ${String(map.name).padEnd(30)} | ${map._id}`);

    if (sl > 0) {
      hasStatic++;
      map.staticLights.forEach((sl, i) => {
        console.log(`    staticLight[${i}]: col=${sl.col} row=${sl.row} r=${sl.radius} color=${sl.color}`);
      });
    }
    if (dl > 0) {
      hasDynamic++;
      console.log(`    ${dl} luz(ces) dinámica(s)`);
    }
    if (sl === 0 && dl === 0) hasNeither++;
  }

  console.log('\n─────────────────────────────────────────');
  console.log(`  Con staticLights: ${hasStatic}`);
  console.log(`  Con lights[]:     ${hasDynamic}`);
  console.log(`  Sin luces:        ${hasNeither}`);
  console.log('─────────────────────────────────────────\n');

  if (hasStatic === 0 && hasDynamic === 0) {
    console.log('[INFO] Ningún mapa tiene luces de ningún tipo.');
    console.log('       La migración no es necesaria.');
  } else if (hasStatic === 0) {
    console.log('[INFO] No hay staticLights — la migración no es necesaria.');
    console.log('       Los mapas ya usan el nuevo sistema de lights[].');
  } else {
    console.log(`[INFO] Hay ${hasStatic} mapa(s) con staticLights para migrar.`);
    console.log('       Corrí migrate-staticlights-to-lights.js --dry-run');
  }

  await mongoose.disconnect();
}

run().catch(e => { console.error(e); process.exit(1); });
