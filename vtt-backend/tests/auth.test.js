require('./setup');
const request = require('supertest');
const app     = require('../src/app');
const { registerUser, authHeader } = require('./helpers');

describe('Auth', () => {

  // ── Registro ──────────────────────────────────────────────────
  describe('POST /api/auth/register', () => {
    it('crea un usuario y devuelve tokens', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'player1', email: 'p1@test.com', password: 'password123' });

      expect(res.status).toBe(201);
      expect(res.body.user.username).toBe('player1');
      expect(res.body.accessToken).toBeDefined();
      expect(res.body.refreshToken).toBeDefined();
      // Nunca devolver la contraseña
      expect(res.body.user.password).toBeUndefined();
    });

    it('rechaza email duplicado con 409', async () => {
      await registerUser();
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'other', email: 'test@example.com', password: 'password123' });

      expect(res.status).toBe(409);
    });

    it('rechaza contraseña corta con 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ username: 'x', email: 'x@x.com', password: '123' });

      expect(res.status).toBe(400);
    });
  });

  // ── Login ──────────────────────────────────────────────────────
  describe('POST /api/auth/login', () => {
    it('devuelve tokens con credenciales válidas', async () => {
      await registerUser();
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'password123' });

      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
    });

    it('rechaza contraseña incorrecta con 401', async () => {
      await registerUser();
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'test@example.com', password: 'wrongpassword' });

      expect(res.status).toBe(401);
    });
  });

  // ── Refresh ────────────────────────────────────────────────────
  describe('POST /api/auth/refresh', () => {
    it('rota tokens correctamente', async () => {
      const { refreshToken: old } = await registerUser();

      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: old });

      expect(res.status).toBe(200);
      expect(res.body.accessToken).toBeDefined();
      // El nuevo refresh token debe ser distinto al viejo
      expect(res.body.refreshToken).not.toBe(old);
    });

    it('detecta reutilización de token y cierra sesión', async () => {
      const { refreshToken: old } = await registerUser();

      // Primera rotación: válida — invalida el token viejo en DB
      await request(app).post('/api/auth/refresh').send({ refreshToken: old });

      // Segunda rotación con el mismo token viejo: debe fallar
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({ refreshToken: old });

      expect(res.status).toBe(401);
    });
  });

  // ── Rutas protegidas ───────────────────────────────────────────
  describe('GET /api/auth/me', () => {
    it('devuelve el perfil con token válido', async () => {
      const { accessToken } = await registerUser();
      const res = await request(app)
        .get('/api/auth/me')
        .set(authHeader(accessToken));

      expect(res.status).toBe(200);
      expect(res.body.user.email).toBe('test@example.com');
    });

    it('rechaza requests sin token con 401', async () => {
      const res = await request(app).get('/api/auth/me');
      expect(res.status).toBe(401);
    });
  });
});