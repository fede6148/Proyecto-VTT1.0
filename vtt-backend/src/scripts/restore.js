
// ── scripts/restore.js ─────────────────────────────────────────
/**
 * Restaura un backup de MongoDB.
 *
 * Uso:
 *   node scripts/restore.js backups/vtt-backup-2024-11-15.gz
 *
 * ⚠️  DESTRUCTIVO: reemplaza la base de datos actual.
 *     Usar solo en emergencias o para migrar datos.
 */

// Este script es independiente, requiere correrlo como:
// node scripts/restore.js <archivo.gz>
if (require.main === module) {
  const { execSync } = require('child_process');
  require('dotenv').config();

  const MONGO_URI = process.env.MONGO_URI;
  const file      = process.argv[2];

  if (!file) {
    console.error('Usage: node scripts/restore.js <backup.gz>');
    process.exit(1);
  }

  if (!require('fs').existsSync(file)) {
    console.error(`File not found: ${file}`);
    process.exit(1);
  }

  console.log(`[restore] Restoring from ${file}...`);
  console.log('[restore] ⚠️  This will overwrite the current database!');
  console.log('[restore] Press Ctrl+C in the next 5 seconds to cancel...');

  setTimeout(() => {
    try {
      execSync(
        `mongorestore --uri="${MONGO_URI}" --archive="${file}" --gzip --drop`,
        { stdio: 'inherit' }
      );
      console.log('[restore] ✓ Restore completed');
    } catch (err) {
      console.error('[restore] ✗ Restore failed:', err.message);
      process.exit(1);
    }
  }, 5000);
}