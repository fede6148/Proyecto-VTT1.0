/**
 * env.js
 *
 * Valida y exporta todas las variables de entorno al arrancar.
 * Si alguna requerida falta, el proceso muere con un mensaje claro
 * en vez de fallar silenciosamente más adelante.
 *
 * Importar este módulo UNA sola vez, al inicio de server.js,
 * antes que cualquier otro módulo propio.
 *
 * Uso:
 *   const env = require('./config/env');
 *   env.MONGO_URI   // string garantizado
 */

require('dotenv').config();

// ─── Definición de variables ──────────────────────────────────
const schema = {
  // Servidor
  PORT:        { required: false, default: '3000' },
  NODE_ENV:    { required: false, default: 'development' },
  CLIENT_URL:  { required: true  },
  BASE_URL:    { required: true  },

  // Base de datos
  MONGO_URI:   { required: true  },

  // JWT
  JWT_ACCESS_SECRET:  { required: true,  minLength: 32 },
  JWT_REFRESH_SECRET: { required: true,  minLength: 32 },

  // Storage
  STORAGE_BACKEND:    { required: false, default: 'local',   enum: ['local', 's3'] },
  LOCAL_UPLOAD_DIR:   { required: false, default: 'uploads' },

  // S3 (solo requeridos si STORAGE_BACKEND=s3)
  AWS_REGION:         { required: false },
  AWS_ACCESS_KEY_ID:  { required: false },
  AWS_SECRET_ACCESS_KEY: { required: false },
  S3_BUCKET:          { required: false },
};

// ─── Validación ───────────────────────────────────────────────
const errors = [];
const env    = {};

for (const [key, rules] of Object.entries(schema)) {
  const raw = process.env[key];

  // Aplicar default si no está definida
  if (!raw && rules.default !== undefined) {
    env[key] = rules.default;
    continue;
  }

  // Verificar requeridas
  if (!raw && rules.required) {
    errors.push(`  ✗ ${key} is required but not set`);
    continue;
  }

  // Verificar longitud mínima
  if (raw && rules.minLength && raw.length < rules.minLength) {
    errors.push(`  ✗ ${key} must be at least ${rules.minLength} characters`);
    continue;
  }

  // Verificar enum
  if (raw && rules.enum && !rules.enum.includes(raw)) {
    errors.push(`  ✗ ${key} must be one of: ${rules.enum.join(', ')} (got "${raw}")`);
    continue;
  }

  env[key] = raw ?? '';
}

// Validación cruzada: S3 requiere sus credenciales
if (env.STORAGE_BACKEND === 's3') {
  ['AWS_REGION', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'S3_BUCKET']
    .filter(k => !process.env[k])
    .forEach(k => errors.push(`  ✗ ${k} is required when STORAGE_BACKEND=s3`));
}

if (errors.length > 0) {
  const message =
    '\n[env] Missing or invalid environment variables:\n\n' +
    errors.join('\n') +
    '\n\nCheck your .env file against .env.example\n';

  if (process.env.NODE_ENV === 'test') {
    throw new Error(message);
  }

  console.error(message);
  process.exit(1);
}


// ─── Helpers de conveniencia ──────────────────────────────────
env.isProduction  = env.NODE_ENV === 'production';
env.isDevelopment = env.NODE_ENV === 'development';
env.PORT          = parseInt(env.PORT, 10);

module.exports = Object.freeze(env);