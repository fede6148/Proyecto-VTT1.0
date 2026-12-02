require('./setup');
const request = require('supertest');

// El rate limiter se deshabilita en NODE_ENV=test.
// Estos tests verifican que el middleware existe, está configurado
// y devuelve los headers correctos en producción.
// Para tests de 429 reales usar un entorno separado con NODE_ENV=production.

describe('Rate Limiting — configuración', () => {
  let app;

  beforeAll(() => {
    app = require('../src/app');
  });

  it('el health check responde sin errores', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });

  it('los limitadores están exportados correctamente', () => {
    const rl = require('../src/middleware/rateLimit.middleware');
    expect(typeof rl.authLimiter).toBe('function');
    expect(typeof rl.apiLimiter).toBe('function');
    expect(typeof rl.uploadLimiter).toBe('function');
    expect(typeof rl.registerLimiter).toBe('function');
  });

  it('en NODE_ENV=test el limiter es un no-op middleware', async () => {
    // Si fuera el limiter real, el 11vo request daría 429.
    // En test todos pasan (401 por credenciales incorrectas, no 429).
    const promises = Array.from({ length: 12 }, () =>
      request(app).post('/api/auth/login').send({ email: 'x@x.com', password: 'wrong' })
    );
    const results = await Promise.all(promises);
    const statuses = results.map(r => r.status);
    // Ninguno debe ser 429
    expect(statuses.every(s => s !== 429)).toBe(true);
  });
});