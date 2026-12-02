/**
 * cors.js
 *
 * Configuración de CORS restrictiva para producción.
 *
 * Problemas del enfoque anterior (cors({ origin: CLIENT_URL })):
 *   - No maneja múltiples orígenes (web + app móvil)
 *   - No diferencia dev/prod
 *   - No configura preflight explícitamente
 *   - Expone todos los headers por defecto
 */

const cors = require('cors');
const env  = require('./env');

// ─── Orígenes permitidos por entorno ─────────────────────────

const ALLOWED_ORIGINS = env.isProduction
  ? [
      env.CLIENT_URL,
      // Agregar app móvil, subdominios, etc. según el proyecto:
      // 'https://app.mivtt.com',
      // 'capacitor://localhost',   // Ionic/Capacitor
      // 'ionic://localhost',
    ]
  : [
      'http://localhost:5173',   // Vite
      'http://localhost:3001',   // Create React App
      'http://localhost:4200',   // Angular
      'http://127.0.0.1:5173',
      env.CLIENT_URL,
    ];

// ─── Función de validación de origen ─────────────────────────

const originValidator = (origin, callback) => {
  // Permitir requests sin origen (Postman, curl, mobile apps nativas)
  if (!origin) return callback(null, true);

  // 👉 MODO DEV: permitir todo
  if (!env.isProduction) {
    return callback(null, true);
  }

  // 👉 PRODUCCIÓN: validar contra lista
  if (ALLOWED_ORIGINS.includes(origin)) {
    return callback(null, true);
  }

  callback(new Error(`CORS: origin ${origin} not allowed`));
};

// ─── Configuración completa ───────────────────────────────────

exports.corsOptions = {
  origin:             originValidator,
  credentials:        true,    // permite cookies y Authorization header

  methods:            ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

  allowedHeaders:     [
    'Content-Type',
    'Authorization',
    'X-Requested-With',
    'Accept',
    'Origin',
  ],

  exposedHeaders:     [
    'RateLimit-Limit',
    'RateLimit-Remaining',
    'RateLimit-Reset',
    'Content-Disposition',   // para descargas de assets
  ],

  // Cuánto tiempo el browser cachea la respuesta preflight (en segundos)
  // 86400 = 24 horas — reduce las peticiones OPTIONS repetidas
  maxAge:             86400,

  // Necesario para que preflight (OPTIONS) responda correctamente
  optionsSuccessStatus: 204,
};

/**
 * Middleware de CORS listo para usar en app.js:
 *
 *   const { corsMiddleware } = require('./config/cors');
 *   app.use(corsMiddleware);
 */
exports.corsMiddleware = cors(exports.corsOptions);

/**
 * Manejar preflight explícitamente para todas las rutas.
 * Agregar ANTES de las rutas en app.js:
 *
 *   app.options('*', corsMiddleware);
 */
exports.handlePreflight = (app) => {
  app.options('*', cors(exports.corsOptions));
};
