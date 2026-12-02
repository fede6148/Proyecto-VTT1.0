
// ── tests/helpers.js ───────────────────────────────────────────
// Funciones reutilizables para crear usuarios, campañas, etc. en tests

const request  = require('supertest');
const app      = require('../src/app');

/**
 * Registra un usuario y devuelve { user, accessToken, refreshToken }
 */
const registerUser = async (overrides = {}) => {
  const data = {
    username: 'testuser',
    email:    'test@example.com',
    password: 'password123',
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(data);
  return res.body;
};

/**
 * Registra un usuario GM
 */
const registerGM = async (overrides = {}) =>
  registerUser({ username: 'testgm', email: 'gm@example.com', ...overrides });

/**
 * Crea una campaña con el token dado y devuelve la campaña
 */
const createCampaign = async (accessToken, overrides = {}) => {
  const res = await request(app)
    .post('/api/campaigns')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ name: 'Test Campaign', system: 'dnd5e', ...overrides });
  return res.body.campaign;
};

/**
 * Crea un mapa dentro de una campaña
 */
const createMap = async (accessToken, campaignId, overrides = {}) => {
  const res = await request(app)
    .post(`/api/campaigns/${campaignId}/maps`)
    .set('Authorization', `Bearer ${accessToken}`)
    .send({ name: 'Test Map', cols: 10, rows: 10, ...overrides });
  return res.body.map;
};

/**
 * Header de autorización listo para usar con supertest
 */
const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { registerUser, registerGM, createCampaign, createMap, authHeader };