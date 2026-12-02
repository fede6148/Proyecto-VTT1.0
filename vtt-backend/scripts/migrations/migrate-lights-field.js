/**
 * One-off migration: copy legacy staticLights into lights when lights is empty.
 * Run from vtt-backend root after deploying Map.js changes:
 *   node scripts/migrations/migrate-lights-field.js
 */
require('../../src/config/env');
const { connectDB } = require('../../src/config/db');
const Map = require('../../src/models/Map');

const run = async () => {
  await connectDB();
  const maps = await Map.find({
    $or: [
      { lights: { $exists: false } },
      { lights: { $size: 0 } },
    ],
    staticLights: { $exists: true, $ne: [] },
  });

  let updated = 0;
  for (const map of maps) {
    map.lights = (map.staticLights ?? []).map((l, i) => ({
      id: l.id ?? `legacy_light_${map._id}_${i}`,
      type: 'point',
      x: l.x ?? ((l.col ?? 0) + 0.5) * (map.cellSize ?? 64),
      y: l.y ?? ((l.row ?? 0) + 0.5) * (map.cellSize ?? 64),
      col: l.col ?? null,
      row: l.row ?? null,
      radius: l.radius ?? 320,
      color: l.color ?? '#ffa040',
      intensity: l.intensity ?? 1,
      enabled: true,
      gmOnly: false,
    }));
    await map.save();
    updated++;
  }

  console.log(`[migrate-lights-field] maps updated: ${updated}`);
  process.exit(0);
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
