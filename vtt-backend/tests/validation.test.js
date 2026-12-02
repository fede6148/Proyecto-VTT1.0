require('./setup');
const request = require('supertest');
const app     = require('../src/app');

// Helper para registrar un usuario y obtener token
const registerUser = async (data = {}) => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({
      username: 'valuser',
      email:    'val@test.com',
      password: 'password123',
      ...data,
    });
  return res;
};

// ─── Auth schemas ─────────────────────────────────────────────

describe('Validación Zod — /api/auth/register', () => {
  it('acepta payload válido', async () => {
    const res = await registerUser();
    expect(res.status).toBe(201);
  });

  it('rechaza username menor a 3 chars', async () => {
    const res = await registerUser({ username: 'ab' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('username');
  });

  it('rechaza username con caracteres especiales', async () => {
    const res = await registerUser({ username: 'us er!' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('username');
  });

  it('rechaza email inválido', async () => {
    const res = await registerUser({ email: 'noesunemail' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('email');
  });

  it('normaliza email a lowercase', async () => {
    const res = await registerUser({ email: 'UPPER@TEST.COM' });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('upper@test.com');
  });

  it('rechaza password menor a 8 chars', async () => {
    const res = await registerUser({ password: '1234567' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('password');
  });

  it('devuelve todos los errores juntos si hay varios', async () => {
    const res = await registerUser({ username: 'x', email: 'bad', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThanOrEqual(2);
  });
});

describe('Validación Zod — /api/auth/login', () => {
  it('rechaza email inválido', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'noemail', password: 'password123' });
    expect(res.status).toBe(400);
  });

  it('rechaza password vacío', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@test.com', password: '' });
    expect(res.status).toBe(400);
  });
});

// ─── Campaign schemas ─────────────────────────────────────────

describe('Validación Zod — /api/campaigns', () => {
  let token;

  beforeEach(async () => {
    const res = await registerUser();
    token = res.body.accessToken;
  });

  it('acepta campaña válida', async () => {
    const res = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Mi Campaña', system: 'dnd5e' });
    expect(res.status).toBe(201);
  });

  it('rechaza nombre menor a 2 chars', async () => {
    const res = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'X' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('name');
  });

  it('rechaza system desconocido', async () => {
    const res = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Campaña', system: 'sistema_inventado' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('system');
  });

  it('aplica defaults: system=dnd5e, settings completo', async () => {
    const res = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Campaña sin extras' });
    expect(res.status).toBe(201);
    expect(res.body.campaign.system).toBe('dnd5e');
    expect(res.body.campaign.settings.maxPlayers).toBe(6);
  });

  it('rechaza inviteCode con longitud incorrecta', async () => {
    const res = await request(app)
      .post('/api/campaigns/join')
      .set('Authorization', `Bearer ${token}`)
      .send({ inviteCode: 'ABC' }); // debe ser 6 chars
    expect(res.status).toBe(400);
  });

  it('normaliza inviteCode a uppercase', async () => {
    // El código no existe pero pasa validación (se normaliza)
    const res = await request(app)
      .post('/api/campaigns/join')
      .set('Authorization', `Bearer ${token}`)
      .send({ inviteCode: 'abc123' });
    // 404 porque no existe, pero no 400 (pasó la validación Zod)
    expect(res.status).toBe(404);
  });
});

// ─── Map schemas ──────────────────────────────────────────────

describe('Validación Zod — /api/campaigns/:id/maps', () => {
  let token, campaignId;

  beforeEach(async () => {
    const reg = await registerUser();
    token = reg.body.accessToken;
    const camp = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Camp' });
    campaignId = camp.body.campaign._id;
  });

  it('acepta mapa válido con defaults', async () => {
    const res = await request(app)
      .post(`/api/campaigns/${campaignId}/maps`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Mapa del dungeon' });
    expect(res.status).toBe(201);
    expect(res.body.map.cols).toBe(30);
    expect(res.body.map.rows).toBe(20);
    expect(res.body.map.cellSize).toBe(64);
  });

  it('rechaza cols fuera de rango', async () => {
    const res = await request(app)
      .post(`/api/campaigns/${campaignId}/maps`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Mapa', cols: 500 }); // máximo 200
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('cols');
  });

  it('rechaza imageUrl inválida', async () => {
    const res = await request(app)
      .post(`/api/campaigns/${campaignId}/maps`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Mapa', imageUrl: 'no-es-una-url' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].field).toBe('imageUrl');
  });

  it('rechaza obstacles con valores distintos de 0 y 1', async () => {
    // Crear mapa primero
    const mapRes = await request(app)
      .post(`/api/campaigns/${campaignId}/maps`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Mapa', cols: 5, rows: 5 });
    const mapId = mapRes.body.map._id;

    const res = await request(app)
      .patch(`/api/campaigns/${campaignId}/maps/${mapId}/obstacles`)
      .set('Authorization', `Bearer ${token}`)
      .send({ obstacles: [0, 1, 2, 0, 1] }); // 2 no es válido
    expect(res.status).toBe(400);
  });
});

// ─── ObjectId params ──────────────────────────────────────────

describe('Validación Zod — params ObjectId', () => {
  let token;

  beforeEach(async () => {
    const res = await registerUser();
    token = res.body.accessToken;
  });

  it('rechaza campaignId inválido en la URL', async () => {
    const res = await request(app)
      .get('/api/campaigns/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('rechaza mapId inválido en la URL', async () => {
    const res = await request(app)
      .get('/api/campaigns/507f1f77bcf86cd799439011/maps/invalid')
      .set('Authorization', `Bearer ${token}`);
    expect([400, 403]).toContain(res.status);
  });
});