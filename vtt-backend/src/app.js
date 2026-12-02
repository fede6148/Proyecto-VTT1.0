// VERSION 4 ── src/app.js ─────────────────────────────────────────────────

const express = require('express');
const helmet  = require('helmet');
const env     = require('./config/env');

// ── Seguridad ──────────────────────────────────────────────────
const { corsMiddleware, handlePreflight } = require('./config/cors');
const { apiLimiter, authLimiter, uploadLimiter, registerLimiter }
                                          = require('./middleware/rateLimit.middleware');

// ── Logging ────────────────────────────────────────────────────
const logger                = require('./utils/logger');
const { requestLogger }     = require('./utils/logger');

// ── Rutas ──────────────────────────────────────────────────────
const authRoutes       = require('./routes/auth.routes');
const campaignRoutes   = require('./routes/campaign.routes');
const characterRoutes  = require('./routes/character.routes');
const mapRoutes        = require('./routes/map.routes');
const assetRoutes      = require('./routes/asset.routes');
const userRoutes       = require('./routes/user.routes');
const encounterRoutes  = require('./routes/encounter.routes');
const compendiumRoutes = require('./routes/compendium.routes');

// ── Middleware ─────────────────────────────────────────────────
const { errorHandler } = require('./middleware/error.middleware');

const app = express();

// ── Seguridad HTTP ─────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }, // necesario para assets
}));

// CORS: preflight primero, luego el middleware general
handlePreflight(app);
app.use(corsMiddleware);

// ── Parseo ─────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: false }));

// ── Logging HTTP ───────────────────────────────────────────────
if (env.NODE_ENV !== 'test') {
  app.use(requestLogger);
}

// ── Archivos estáticos (solo backend local) ────────────────────
if (env.STORAGE_BACKEND === 'local') {
  app.use('/uploads', express.static(env.LOCAL_UPLOAD_DIR));
}

// ── Rate limiting global ───────────────────────────────────────
app.use('/api/', apiLimiter);

// ── Rutas REST ─────────────────────────────────────────────────

// Auth: limitadores más estrictos por ruta
app.use('/api/auth/register', registerLimiter);
app.use('/api/auth/login',    authLimiter);
app.use('/api/auth/refresh',  authLimiter);
app.use('/api/auth',          authRoutes);

app.use('/api/users',         userRoutes);
app.use('/api/campaigns',     campaignRoutes);

// Subrutas anidadas
app.use('/api/campaigns/:campaignId/characters',  characterRoutes);
app.use('/api/campaigns/:campaignId/maps',        mapRoutes);
app.use('/api/campaigns/:campaignId/encounters',  encounterRoutes);
app.use('/api/campaigns/:campaignId/compendium',  compendiumRoutes);

// Assets: rate limit de upload
app.use('/api/campaigns/:campaignId/assets', uploadLimiter, assetRoutes);

// ── Health check ───────────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({
    status:  'ok',
    env:     env.NODE_ENV,
    ts:      Date.now(),
  });
});

// ── 404 ────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// ── Manejo global de errores (siempre al final) ────────────────
app.use(errorHandler);

module.exports = app;
