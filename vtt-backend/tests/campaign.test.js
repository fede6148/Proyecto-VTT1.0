require('./setup');
// ── tests/campaign.test.js ─────────────────────────────────────
const request = require('supertest');
const app     = require('../src/app');
const { registerUser, createCampaign, authHeader } = require('./helpers');

describe('Campaigns', () => {
  let token, campaign;

  beforeEach(async () => {
    ({ accessToken: token } = await registerUser());
    campaign = await createCampaign(token);
  });

  describe('POST /api/campaigns', () => {
    it('crea campaña y registra al creador como owner', async () => {
      expect(campaign.name).toBe('Test Campaign');
      expect(campaign.members[0].role).toBe('owner');
    });

    it('rechaza nombre vacío', async () => {
      const res = await request(app)
        .post('/api/campaigns')
        .set(authHeader(token))
        .send({ name: '' });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/campaigns', () => {
    it('lista las campañas del usuario', async () => {
      const res = await request(app)
        .get('/api/campaigns')
        .set(authHeader(token));
      expect(res.status).toBe(200);
      expect(res.body.campaigns).toHaveLength(1);
    });
  });

  describe('POST /api/campaigns/join', () => {
    it('permite a un segundo usuario unirse por código', async () => {
      const { accessToken: token2 } = await registerUser({
        username: 'player2', email: 'p2@test.com',
      });

      const res = await request(app)
        .post('/api/campaigns/join')
        .set(authHeader(token2))
        .send({ inviteCode: campaign.inviteCode });

      expect(res.status).toBe(200);
      expect(res.body.campaign.members).toHaveLength(2);
    });

    it('rechaza código de invitación inválido', async () => {
      const { accessToken: token2 } = await registerUser({
        username: 'player2', email: 'p2@test.com',
      });
      const res = await request(app)
        .post('/api/campaigns/join')
        .set(authHeader(token2))
        .send({ inviteCode: 'XXXXXX' });
      expect(res.status).toBe(404);
    });

    it('rechaza unirse dos veces', async () => {
      const res = await request(app)
        .post('/api/campaigns/join')
        .set(authHeader(token))
        .send({ inviteCode: campaign.inviteCode });
      expect(res.status).toBe(409);
    });
  });

  describe('POST /api/campaigns/:id/invite/regenerate', () => {
    it('genera un código nuevo distinto al anterior', async () => {
      const oldCode = campaign.inviteCode;
      const res = await request(app)
        .post(`/api/campaigns/${campaign._id}/invite/regenerate`)
        .set(authHeader(token));
      expect(res.status).toBe(200);
      expect(res.body.inviteCode).not.toBe(oldCode);
    });
  });
});
