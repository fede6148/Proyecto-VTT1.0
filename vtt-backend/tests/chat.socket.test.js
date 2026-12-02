

// ── tests/chat.socket.test.js ──────────────────────────────────
const request = require('supertest');
const app2    = require('../src/app');
const setup   = require('./socket.setup');

beforeAll(setup.startServer);
afterAll(setup.stopServer);
afterEach(setup.clearDB);

describe('Chat Socket', () => {
  let gmSocket, playerSocket, campaignId, gmToken, playerToken;

  beforeEach(async () => {
    // Registrar GM y jugador
    ({ accessToken: gmToken }     = await setup.registerUser({ username: 'gmuser',     email: 'gm@t.com' }));
    ({ accessToken: playerToken } = await setup.registerUser({ username: 'player1', email: 'pl@t.com' }));

    const campaign = await setup.createCampaign(gmToken);
    campaignId = campaign._id;

    // Jugador se une
    await request(app2)
      .post('/api/campaigns/join')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ inviteCode: campaign.inviteCode });

    gmSocket     = await setup.connectAndJoin(gmToken,     campaignId);
    playerSocket = await setup.connectAndJoin(playerToken, campaignId);
  });

  afterEach(() => {
    gmSocket?.disconnect();
    playerSocket?.disconnect();
  });

  // ── Mensaje OOC ──────────────────────────────────────────────
  it('broadcast un mensaje OOC a toda la sala', async () => {
    gmSocket.emit('chat:message', { campaignId, content: 'Hola a todos' });

    const [msgGM, msgPlayer] = await Promise.all([
      setup.waitFor(gmSocket,     'chat:message'),
      setup.waitFor(playerSocket, 'chat:message'),
    ]);

    expect(msgGM.content).toBe('Hola a todos');
    expect(msgGM.type).toBe('ooc');
    expect(msgPlayer.content).toBe('Hola a todos');
  });

  // ── Comando /say → IC ────────────────────────────────────────
  it('convierte /say en mensaje IC', async () => {
    gmSocket.emit('chat:message', { campaignId, content: '/say Avanzamos hacia la mazmorra' });
    const msg = await setup.waitFor(gmSocket, 'chat:message');

    expect(msg.type).toBe('ic');
    expect(msg.content).toBe('Avanzamos hacia la mazmorra');
  });

  // ── Comando /me → emote ──────────────────────────────────────
  it('convierte /me en emote', async () => {
    playerSocket.emit('chat:message', { campaignId, content: '/me saca su espada' });
    const msg = await setup.waitFor(playerSocket, 'chat:message');

    expect(msg.type).toBe('emote');
    expect(msg.content).toBe('saca su espada');
  });

  // ── Whisper ──────────────────────────────────────────────────
  it('whisper llega al destinatario y al emisor, no a otros', async () => {
    // Registrar tercer usuario para confirmar que NO recibe el whisper
    const { accessToken: t3 } = await setup.registerUser({ username: 'player3', email: 'p3@t.com' });
    await request(app2)
      .post('/api/campaigns/join')
      .set('Authorization', `Bearer ${t3}`)
      .send({ inviteCode: (await request(app2)
        .get(`/api/campaigns/${campaignId}`)
        .set('Authorization', `Bearer ${gmToken}`)
      ).body.campaign.inviteCode });

    const socket3 = await setup.connectAndJoin(t3, campaignId);

    // Obtener userId del jugador
    const meRes = await request(app2)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${playerToken}`);
    const playerId = meRes.body.user.id;

    // GM envía whisper al jugador
    gmSocket.emit('chat:whisper', {
      campaignId,
      recipientId:   playerId,
      recipientName: 'player',
      content:       'Solo para vos',
    });

    const [gmWhisper, playerWhisper] = await Promise.all([
      setup.waitFor(gmSocket,     'chat:whisper'),
      setup.waitFor(playerSocket, 'chat:whisper'),
    ]);

    expect(gmWhisper.content).toBe('Solo para vos');
    expect(playerWhisper.content).toBe('Solo para vos');

    // socket3 NO debe recibir el whisper
    let received = false;
    socket3.once('chat:whisper', () => { received = true; });
    await new Promise(r => setTimeout(r, 300));
    expect(received).toBe(false);

    socket3.disconnect();
  });

  // ── Historial paginado ───────────────────────────────────────
  it('devuelve historial de mensajes al pedir chat:history', async () => {
    // Enviar 3 mensajes
    for (const txt of ['msg1', 'msg2', 'msg3']) {
      gmSocket.emit('chat:message', { campaignId, content: txt });
      await setup.waitFor(gmSocket, 'chat:message');
    }

    gmSocket.emit('chat:history', { campaignId, limit: 10 });
    const { messages } = await setup.waitFor(gmSocket, 'chat:history');

    expect(messages.length).toBeGreaterThanOrEqual(3);
    expect(messages[0].content).toBe('msg1');
  });

  // ── El GM elimina un mensaje ─────────────────────────────────
  it('el GM puede eliminar un mensaje y se notifica a la sala', async () => {
    playerSocket.emit('chat:message', { campaignId, content: 'mensaje a borrar' });
    const msg = await setup.waitFor(gmSocket, 'chat:message');

    gmSocket.emit('chat:delete', { campaignId, messageId: msg.id });

    const [delGM, delPlayer] = await Promise.all([
      setup.waitFor(gmSocket,     'chat:deleted'),
      setup.waitFor(playerSocket, 'chat:deleted'),
    ]);

    expect(delGM.messageId).toBe(msg.id);
    expect(delPlayer.messageId).toBe(msg.id);
  });
});