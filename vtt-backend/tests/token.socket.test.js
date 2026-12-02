/**
 * token.socket.test.js
 *
 * Cubre:
 *   token:create  → GM crea token en mapa
 *   token:delete  → GM / dueño elimina token
 *   token:move    → autorizado mueve token
 *   token:update  → GM / dueño actualiza stats
 *   token:hp      → actualiza HP y condición dying
 */

require('./setup');
const request = require('supertest');
const setup   = require('./socket.setup');

beforeAll(setup.startServer);
afterAll(async () => { await setup.stopServer(); await setup.teardown(); });
afterEach(setup.clearDB);

// ─── Helpers ──────────────────────────────────────────────────

const createMap = async (token, campaignId) => {
  const app = setup.getApp ? setup.getApp() : require('../src/app');
  const res = await request(app)
    .post(`/api/campaigns/${campaignId}/maps`)
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Test Map', cols: 10, rows: 10 });
  return res.body.map;
};

// ─── Suite ────────────────────────────────────────────────────

describe('Token Socket', () => {
  let gmSocket, playerSocket;
  let gmToken, playerToken;
  let campaignId, mapId;
  let app;

  beforeEach(async () => {
    app = require('../src/app');

    ({ accessToken: gmToken }     = await setup.registerUser({ username: 'gmuser',  email: 'gm@t.com' }));
    ({ accessToken: playerToken } = await setup.registerUser({ username: 'player1', email: 'pl@t.com' }));

    const campaign = await setup.createCampaign(gmToken);
    campaignId = campaign._id;

    await request(app)
      .post('/api/campaigns/join')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ inviteCode: campaign.inviteCode });

    const map = await createMap(gmToken, campaignId);
    mapId = map._id;

    gmSocket     = await setup.connectAndJoin(gmToken,     campaignId);
    playerSocket = await setup.connectAndJoin(playerToken, campaignId);
  });

  afterEach(() => {
    gmSocket?.disconnect();
    playerSocket?.disconnect();
  });

  // ── token:create ─────────────────────────────────────────────

  describe('token:create', () => {
    it('el GM puede crear un token y todos lo reciben', async () => {
      gmSocket.emit('token:create', {
        campaignId, mapId,
        name: 'Aragorn', col: 3, row: 4,
        isPlayerToken: false,
        hp: { current: 45, max: 45 },
      });

      const [tokenGM, tokenPlayer] = await Promise.all([
        setup.waitFor(gmSocket,     'token:created'),
        setup.waitFor(playerSocket, 'token:created'),
      ]);

      expect(tokenGM.name).toBe('Aragorn');
      expect(tokenGM.col).toBe(3);
      expect(tokenGM.row).toBe(4);
      expect(tokenPlayer.name).toBe('Aragorn');
    });

    it('un jugador NO puede crear tokens', async () => {
      playerSocket.emit('token:create', {
        campaignId, mapId, name: 'Hack', col: 0, row: 0,
      });
      const err = await setup.waitFor(playerSocket, 'vtt:error');
      expect(err.msg).toMatch(/GM only/i);
    });

    it('el GM no puede crear token en mapa de otra campaña', async () => {
      gmSocket.emit('token:create', {
        campaignId, mapId: '000000000000000000000001',
        name: 'Hack', col: 0, row: 0,
      });
      const err = await setup.waitFor(gmSocket, 'vtt:error');
      expect(err.msg).toMatch(/not found/i);
    });
  });

  // ── token:delete ─────────────────────────────────────────────

  describe('token:delete', () => {
    let tokenId;

    beforeEach(async () => {
      gmSocket.emit('token:create', {
        campaignId, mapId, name: 'Goblin', col: 1, row: 1,
        isPlayerToken: false, hp: { current: 10, max: 10 },
      });
      const created = await setup.waitFor(gmSocket, 'token:created');
      tokenId = created._id;
    });

    it('el GM puede eliminar cualquier token', async () => {
      gmSocket.emit('token:delete', { campaignId, tokenId });

      const [delGM, delPlayer] = await Promise.all([
        setup.waitFor(gmSocket,     'token:deleted'),
        setup.waitFor(playerSocket, 'token:deleted'),
      ]);

      expect(delGM.tokenId).toBe(tokenId);
      expect(delPlayer.tokenId).toBe(tokenId);
    });

    it('un jugador NO puede eliminar un token ajeno', async () => {
      playerSocket.emit('token:delete', { campaignId, tokenId });
      const err = await setup.waitFor(playerSocket, 'vtt:error');
      expect(err.msg).toMatch(/not allowed/i);
    });
  });

  // ── token:move ───────────────────────────────────────────────

  describe('token:move', () => {
    let tokenId;

    beforeEach(async () => {
      gmSocket.emit('token:create', {
        campaignId, mapId, name: 'Legolas', col: 0, row: 0,
        isPlayerToken: false, hp: { current: 35, max: 35 },
      });
      const created = await setup.waitFor(gmSocket, 'token:created');
      tokenId = created._id;
    });

    it('el GM puede mover cualquier token', async () => {
      gmSocket.emit('token:move', { campaignId, tokenId, col: 5, row: 5 });

      const moved = await setup.waitFor(gmSocket, 'token:moved');
      expect(moved.col).toBe(5);
      expect(moved.row).toBe(5);
      expect(moved.tokenId).toBe(tokenId);
    });

    it('un jugador NO puede mover un token ajeno', async () => {
      playerSocket.emit('token:move', { campaignId, tokenId, col: 9, row: 9 });
      const err = await setup.waitFor(playerSocket, 'vtt:error');
      expect(err.msg).toMatch(/not allowed/i);
    });
  });

  // ── token:update ─────────────────────────────────────────────

  describe('token:update', () => {
    let tokenId;

    beforeEach(async () => {
      gmSocket.emit('token:create', {
        campaignId, mapId, name: 'Orco', col: 2, row: 2,
        isPlayerToken: false, hp: { current: 20, max: 20 },
      });
      const created = await setup.waitFor(gmSocket, 'token:created');
      tokenId = created._id;
    });

    it('el GM puede actualizar nombre y visibilidad', async () => {
      gmSocket.emit('token:update', {
        campaignId, tokenId,
        name:      'Orco Jefe',
        isVisible: false,
      });

      const updated = await setup.waitFor(gmSocket, 'token:updated');
      expect(updated.name).toBe('Orco Jefe');
      expect(updated.isVisible).toBe(false);
    });

    it('un jugador NO puede actualizar un token ajeno', async () => {
      playerSocket.emit('token:update', {
        campaignId, tokenId, name: 'Hack',
      });
      const err = await setup.waitFor(playerSocket, 'vtt:error');
      expect(err.msg).toMatch(/not allowed/i);
    });
  });

  // ── token:hp ─────────────────────────────────────────────────

  describe('token:hp', () => {
    let tokenId;

    beforeEach(async () => {
      gmSocket.emit('token:create', {
        campaignId, mapId, name: 'Troll', col: 5, row: 5,
        isPlayerToken: false, hp: { current: 60, max: 60 },
      });
      const created = await setup.waitFor(gmSocket, 'token:created');
      tokenId = created._id;
    });

    it('el GM puede reducir HP y todos lo reciben', async () => {
      gmSocket.emit('token:hp', { campaignId, tokenId, current: 40 });

      const [hpGM, hpPlayer] = await Promise.all([
        setup.waitFor(gmSocket,     'token:hp'),
        setup.waitFor(playerSocket, 'token:hp'),
      ]);

      expect(hpGM.hp.current).toBe(40);
      expect(hpPlayer.hp.current).toBe(40);
    });

    it('el HP no puede ser negativo — se clampea a 0', async () => {
      gmSocket.emit('token:hp', { campaignId, tokenId, current: -99 });

      const result = await setup.waitFor(gmSocket, 'token:hp');
      expect(result.hp.current).toBe(0);
    });

    it('aplica condición dying cuando HP llega a 0', async () => {
      gmSocket.emit('token:hp', { campaignId, tokenId, current: 0 });

      const [hpResult, condResult] = await Promise.all([
        setup.waitFor(gmSocket, 'token:hp'),
        setup.waitFor(gmSocket, 'effect:condition:updated'),
      ]);

      expect(hpResult.hp.current).toBe(0);
      expect(condResult.conditions).toContain('dying');
    });

    it('el HP no puede superar el máximo — se clampea al max', async () => {
      gmSocket.emit('token:hp', { campaignId, tokenId, current: 999 });

      const result = await setup.waitFor(gmSocket, 'token:hp');
      expect(result.hp.current).toBe(60); // max del token
    });

    it('un jugador NO puede modificar HP de un token ajeno', async () => {
      playerSocket.emit('token:hp', { campaignId, tokenId, current: 0 });
      const err = await setup.waitFor(playerSocket, 'vtt:error');
      expect(err.msg).toMatch(/not allowed/i);
    });
  });
});