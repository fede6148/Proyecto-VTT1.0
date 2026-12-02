// ── 1. package.json — script npm test que corre ambas suites ──
// Reemplazar el bloque "scripts" con:
{
  "scripts": {
    "start":         "node server.js",
    "dev":           "nodemon server.js",
    "test":          "npm run test:rest && npm run test:sockets",
    "test:rest":     "cross-env NODE_ENV=test jest --runInBand --testPathPattern=\"(auth|campaign|map|fog)\" --detectOpenHandles --silent",
    "test:sockets":  "cross-env NODE_ENV=test jest --runInBand --testPathPattern=\"socket\" --detectOpenHandles --silent",
    "test:coverage": "npm run test:rest -- --coverage && npm run test:sockets -- --coverage",
    "lint":          "eslint src/**/*.js"
  }
}

// ── 2. src/utils/logger.js — silenciar en NODE_ENV=test ───────
const isDev  = process.env.NODE_ENV === 'development';
const isTest = process.env.NODE_ENV === 'test';

const noop = () => {};

const logger = isTest ? {
  info:  noop,
  warn:  noop,
  error: noop,
  debug: noop,
} : {
  info:  (...a) => console.log (`[${new Date().toISOString()}] INFO `, ...a),
  warn:  (...a) => console.warn(`[${new Date().toISOString()}] WARN `, ...a),
  error: (...a) => console.error(`[${new Date().toISOString()}] ERROR`, ...a),
  debug: (...a) => { if (isDev) console.debug(`[${new Date().toISOString()}] DEBUG`, ...a); },
};

module.exports = logger;
