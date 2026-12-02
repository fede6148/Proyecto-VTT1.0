require('./setup');

// ── tests/map.test.js ──────────────────────────────────────────
const request = require('supertest');
const app     = require('../src/app');
const {
  registerUser, registerGM,
  createCampaign, createMap, authHeader,
} = require('./helpers');

describe('Maps', () => {
  let gmToken, playerToken, campaign;

  beforeEach(async () => {
    ({ accessToken: gmToken }     = await registerGM());
    ({ accessToken: playerToken } = await registerUser());
    campaign = await createCampaign(gmToken);

    // El jugador se une a la campaña
    await request(app)
      .post('/api/campaigns/join')
      .set(authHeader(playerToken))
      .send({ inviteCode: campaign.inviteCode });
  });

  describe('POST /api/campaigns/:id/maps', () => {
    it('el GM puede crear un mapa', async () => {
      const res = await request(app)
        .post(`/api/campaigns/${campaign._id}/maps`)
        .set(authHeader(gmToken))
        .send({ name: 'Dungeon', cols: 20, rows: 15 });

      expect(res.status).toBe(201);
      expect(res.body.map.cols).toBe(20);
    });

    it('un jugador NO puede crear mapas', async () => {
      const res = await request(app)
        .post(`/api/campaigns/${campaign._id}/maps`)
        .set(authHeader(playerToken))
        .send({ name: 'Hack Map' });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/campaigns/:id/maps/:mapId', () => {
    it('el GM recibe la capa de obstáculos', async () => {
      const map = await createMap(gmToken, campaign._id);
      const res = await request(app)
        .get(`/api/campaigns/${campaign._id}/maps/${map._id}`)
        .set(authHeader(gmToken));

      expect(res.status).toBe(200);
      expect(res.body.map.obstacles).toBeDefined();
    });

    it('el jugador NO recibe la capa de obstáculos', async () => {
      const map = await createMap(gmToken, campaign._id);
      const res = await request(app)
        .get(`/api/campaigns/${campaign._id}/maps/${map._id}`)
        .set(authHeader(playerToken));

      expect(res.status).toBe(200);
      expect(res.body.map.obstacles).toBeUndefined();
    });
  });

  describe('PATCH /api/campaigns/:id/maps/:mapId/obstacles', () => {
    it('el GM puede actualizar obstáculos', async () => {
      const map  = await createMap(gmToken, campaign._id, { cols: 5, rows: 5 });
      const data = Array(25).fill(0);
      data[12]   = 1; // celda central bloqueada

      const res = await request(app)
        .patch(`/api/campaigns/${campaign._id}/maps/${map._id}/obstacles`)
        .set(authHeader(gmToken))
        .send({ obstacles: data });

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(25);
    });

    it('rechaza array con longitud incorrecta', async () => {
      const map = await createMap(gmToken, campaign._id, { cols: 5, rows: 5 });
      const res = await request(app)
        .patch(`/api/campaigns/${campaign._id}/maps/${map._id}/obstacles`)
        .set(authHeader(gmToken))
        .send({ obstacles: [0, 1, 0] }); // longitud incorrecta

      expect(res.status).toBe(400);
    });
  });

  describe('POST /api/campaigns/:id/maps/:mapId/activate', () => {
    it('solo un mapa queda activo a la vez', async () => {
      const map1 = await createMap(gmToken, campaign._id, { name: 'Map 1' });
      const map2 = await createMap(gmToken, campaign._id, { name: 'Map 2' });

      await request(app)
        .post(`/api/campaigns/${campaign._id}/maps/${map1._id}/activate`)
        .set(authHeader(gmToken));

      await request(app)
        .post(`/api/campaigns/${campaign._id}/maps/${map2._id}/activate`)
        .set(authHeader(gmToken));

      // Verificar que map1 ya no está activo
      const res = await request(app)
        .get(`/api/campaigns/${campaign._id}/maps`)
        .set(authHeader(gmToken));

      const active = res.body.maps.filter(m => m.isActive);
      expect(active).toHaveLength(1);
      expect(active[0]._id).toBe(map2._id);
    });
  });
});