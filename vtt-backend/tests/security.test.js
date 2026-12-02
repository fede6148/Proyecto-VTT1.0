/**
 * security.test.js
 *
 * Cubre:
 *   - Rate limiting (auth, register, API general)
 *   - Validación Zod en endpoints
 *   - CORS (orígenes permitidos y bloqueados, preflight)
 */

require('./setup');
const request = require('supertest');
const app     = require('../src/app');

// ─── Rate Limiting ─────────────────────────────────────────────

describe('Rate Limiting', () => {

  describe('Auth limiter — /api/auth/login', () => {
    it('permite hasta 10 intentos fallidos', async () => {
      const requests = Array.from({ length: 10 }, () =>
        request(app)
          .post('/api/auth/login')
          .send({ email: 'x@x.com', password: 'wrongpass' })
      );
      const responses = await Promise.all(requests);
      // Todos deben ser 401 (credenciales inválidas), no 429
      responses.forEach(r => expect(r.status).toBe(401));
    });

    it('bloquea el intento 11 con 429', async () => {
      // Hacer 10 intentos para agotar el límite
      for (let i = 0; i < 10; i++) {
        await request(app)
          .post('/api/auth/login')
          .send({ email: 'x@x.com', password: 'wrong' });
      }
      // El intento 11 debe ser bloqueado
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'x@x.com', password: 'wrong' });

      expect(res.status).toBe(429);
      expect(res.body.error).toMatch(/too many/i);
    });

    it('devuelve headers RateLimit estándar', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'x@x.com', password: 'wrong' });

      expect(res.headers['ratelimit-limit']).toBeDefined();
      expect(res.headers['ratelimit-remaining']).toBeDefined();
    });
  });

  describe('Register limiter — /api/auth/register', () => {
    it('bloquea más de 5 registros por hora', async () => {
      // 5 registros válidos
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/auth/register')
          .send({
            username: `user${i}xxx`,
            email:    `user${i}@test.com`,
            password: 'password123',
          });
      }
      // El 6to debe ser bloqueado
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'extra', email: 'extra@test.com', password: 'password123' });

      expect(res.status).toBe(429);
    });
  });
});

// ─── Validación Zod ───────────────────────────────────────────

describe('Validación de input (Zod)', () => {

  describe('POST /api/auth/register', () => {
    it('rechaza username con caracteres especiales', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'user@name!', email: 'u@u.com', password: 'password123' });

      expect(res.status).toBe(400);
      expect(res.body.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: 'username' }),
        ])
      );
    });

    it('rechaza email malformado', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'validuser', email: 'notanemail', password: 'password123' });

      expect(res.status).toBe(400);
      expect(res.body.details[0].field).toBe('email');
    });

    it('rechaza contraseña menor a 8 chars', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'validuser', email: 'v@v.com', password: '123' });

      expect(res.status).toBe(400);
      expect(res.body.details[0].field).toBe('password');
    });

    it('devuelve múltiples errores si varios campos fallan', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'x', email: 'bad', password: '123' });

      expect(res.status).toBe(400);
      expect(res.body.details.length).toBeGreaterThanOrEqual(2);
    });

    it('acepta datos válidos', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'validuser', email: 'valid@email.com', password: 'securepass123' });

      expect(res.status).toBe(201);
    });
  });

  describe('POST /api/campaigns', () => {
    let token;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'gmuser2', email: 'gm2@test.com', password: 'password123' });
      token = res.body.accessToken;
    });

    it('rechaza nombre de campaña vacío', async () => {
      const res = await request(app)
        .post('/api/campaigns')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: '' });

      expect(res.status).toBe(400);
      expect(res.body.details[0].field).toBe('name');
    });

    it('rechaza sistema de juego inválido', async () => {
      const res = await request(app)
        .post('/api/campaigns')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Mi Campaña', system: 'invalid_system' });

      expect(res.status).toBe(400);
      expect(res.body.details[0].field).toBe('system');
    });

    it('aplica defaults: system=dnd5e si no se especifica', async () => {
      const res = await request(app)
        .post('/api/campaigns')
        .set('Authorization', `Bearer ${token}`)
        .send({ name: 'Campaña sin sistema' });

      expect(res.status).toBe(201);
      expect(res.body.campaign.system).toBe('dnd5e');
    });

    it('acepta todos los sistemas válidos', async () => {
      for (const system of ['dnd5e', 'pf2e', 'coc', 'custom']) {
        const res = await request(app)
          .post('/api/campaigns')
          .set('Authorization', `Bearer ${token}`)
          .send({ name: `Campaña ${system}`, system });
        expect(res.status).toBe(201);
      }
    });
  });

  describe('POST /api/campaigns/join', () => {
    let token;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'joinuser', email: 'join@test.com', password: 'password123' });
      token = res.body.accessToken;
    });

    it('rechaza invite code con longitud incorrecta', async () => {
      const res = await request(app)
        .post('/api/campaigns/join')
        .set('Authorization', `Bearer ${token}`)
        .send({ inviteCode: 'ABC' });  // debe ser 6 chars

      expect(res.status).toBe(400);
      expect(res.body.details[0].field).toBe('inviteCode');
    });
  });
});

// ─── CORS ──────────────────────────────────────────────────────

describe('CORS', () => {
  it('permite requests desde origen válido', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  it('bloquea requests desde origen no permitido', async () => {
    const res = await request(app)
      .get('/health')
      .set('Origin', 'http://evil.com');

    // El header no debe estar presente o debe ser undefined
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('responde correctamente a preflight OPTIONS', async () => {
    const res = await request(app)
      .options('/api/auth/login')
      .set('Origin',                         'http://localhost:5173')
      .set('Access-Control-Request-Method',  'POST')
      .set('Access-Control-Request-Headers', 'Content-Type,Authorization');

    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-methods']).toContain('POST');
    expect(res.headers['access-control-allow-headers']).toContain('Authorization');
    expect(res.headers['access-control-max-age']).toBe('86400');
  });

  it('permite requests sin origen (Postman, curl)', async () => {
    const res = await request(app).get('/health');
    // Sin Origin header debe responder normalmente
    expect(res.status).toBe(200);
  });
});