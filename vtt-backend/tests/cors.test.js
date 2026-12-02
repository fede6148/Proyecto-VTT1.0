
// ── tests/cors.test.js ─────────────────────────────────────────
require('./setup');
const request = require('supertest');
const app     = require('../src/app');

describe('CORS', () => {

  // ── Orígenes permitidos ──────────────────────────────────────

  it('permite requests desde CLIENT_URL', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', process.env.CLIENT_URL || 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBeDefined();
    expect(res.status).toBe(200);
  });

  it('permite requests desde localhost:5173 en desarrollo', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('rechaza requests desde orígenes no permitidos', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'http://sitio-malicioso.com');

    // CORS rechaza con status 500 (error de CORS) o sin el header
    const allowed = res.headers['access-control-allow-origin'];
    expect(allowed).not.toBe('http://sitio-malicioso.com');
  });

  it('permite credentials (Authorization header)', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  // ── Preflight OPTIONS ────────────────────────────────────────

  it('responde correctamente a requests OPTIONS (preflight)', async () => {
    const res = await request(app)
      .options('/api/auth/login')
      .set('Origin',                         'http://localhost:5173')
      .set('Access-Control-Request-Method',  'POST')
      .set('Access-Control-Request-Headers', 'Content-Type, Authorization');

    // Preflight debe responder 204
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-methods']).toBeDefined();
    expect(res.headers['access-control-allow-headers']).toBeDefined();
  });

  it('el preflight incluye max-age para cachear el resultado', async () => {
    const res = await request(app)
      .options('/api/campaigns')
      .set('Origin',                        'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST');

    expect(res.headers['access-control-max-age']).toBeDefined();
    expect(parseInt(res.headers['access-control-max-age'])).toBeGreaterThan(0);
  });

  it('expone los headers de rate limit al cliente', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:5173');

    const exposed = res.headers['access-control-expose-headers'] ?? '';
    // Verificar que al menos un header de rate limit está expuesto
    expect(
      exposed.toLowerCase().includes('ratelimit') ||
      exposed.toLowerCase().includes('retry-after')
    ).toBe(true);
  });

  // ── Métodos HTTP ─────────────────────────────────────────────

  it('permite los métodos HTTP estándar', async () => {
    const res = await request(app)
      .options('/api/campaigns')
      .set('Origin',                        'http://localhost:5173')
      .set('Access-Control-Request-Method', 'DELETE');

    const methods = res.headers['access-control-allow-methods'] ?? '';
    expect(methods).toMatch(/DELETE/i);
    expect(methods).toMatch(/GET/i);
    expect(methods).toMatch(/POST/i);
    expect(methods).toMatch(/PATCH/i);
  });
});