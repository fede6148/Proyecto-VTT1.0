// ── scripts/backup.js ──────────────────────────────────────────
/**
 * Backup de MongoDB a un archivo .gz con fecha.
 *
 * Uso:
 *   node scripts/backup.js
 *   node scripts/backup.js --dir /backups/custom
 *
 * Cron sugerido (diario a las 3am):
 *   0 3 * * * cd /app && node scripts/backup.js >> logs/backup.log 2>&1
 *
 * Requiere: mongodump instalado en el sistema
 */

const { execSync }  = require('child_process');
const path          = require('path');
const fs            = require('fs');
require('dotenv').config();

const MONGO_URI  = process.env.MONGO_URI;
const BACKUP_DIR = process.argv[3] ?? path.resolve('backups');
const RETAIN_DAYS = parseInt(process.env.BACKUP_RETAIN_DAYS ?? '7');

if (!MONGO_URI) {
  console.error('[backup] MONGO_URI not set');
  process.exit(1);
}

// Crear directorio si no existe
fs.mkdirSync(BACKUP_DIR, { recursive: true });

const date     = new Date().toISOString().slice(0, 10);  // YYYY-MM-DD
const filename = `vtt-backup-${date}.gz`;
const dest     = path.join(BACKUP_DIR, filename);

console.log(`[backup] Starting backup → ${dest}`);

try {
  execSync(
    `mongodump --uri="${MONGO_URI}" --archive="${dest}" --gzip`,
    { stdio: 'inherit' }
  );
  console.log(`[backup] ✓ Backup completed: ${filename}`);
} catch (err) {
  console.error('[backup] ✗ Backup failed:', err.message);
  process.exit(1);
}

// ─── Limpiar backups viejos ───────────────────────────────────

const files = fs.readdirSync(BACKUP_DIR)
  .filter(f => f.startsWith('vtt-backup-') && f.endsWith('.gz'))
  .map(f => ({
    name: f,
    path: path.join(BACKUP_DIR, f),
    mtime: fs.statSync(path.join(BACKUP_DIR, f)).mtime,
  }))
  .sort((a, b) => b.mtime - a.mtime);

const cutoff = new Date(Date.now() - RETAIN_DAYS * 24 * 60 * 60 * 1000);

files.forEach(file => {
  if (file.mtime < cutoff) {
    fs.unlinkSync(file.path);
    console.log(`[backup] Removed old backup: ${file.name}`);
  }
});

console.log(`[backup] Done. Retained ${Math.min(files.length, RETAIN_DAYS)} backups.`);

