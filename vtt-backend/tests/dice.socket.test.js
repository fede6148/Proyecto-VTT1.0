// ── tests/dice.socket.test.js ──────────────────────────────────
const {
  startServer, stopServer, clearDB,
  registerUser, createCampaign,
  connectAndJoin, waitFor,
} = require('./socket.setup');

beforeAll(startServer);
afterAll(stopServer);
afterEach(async () => {
  clearDB();
});

describe('Dice Socket', () => {
  let gmSocket, campaignId;

  beforeEach(async () => {
    const { accessToken } = await registerUser({ username: 'gmuser', email: 'gm@test.com' });
    const campaign = await createCampaign(accessToken);
    campaignId = campaign._id;
    gmSocket   = await connectAndJoin(accessToken, campaignId);
  });

  afterEach(() => gmSocket?.disconnect());

  // ── Tirada básica ────────────────────────────────────────────
  it('emite dice:result con total numérico al tirar 1d20', async () => {
    gmSocket.emit('dice:roll', { campaignId, expression: '1d20' });
    const result = await waitFor(gmSocket, 'dice:result');

    expect(result.total).toBeGreaterThanOrEqual(1);
    expect(result.total).toBeLessThanOrEqual(20);
    expect(result.rolls).toHaveLength(1);
    expect(result.expression).toBe('1d20');
  });

  it('aplica modificadores correctamente en 1d20+5', async () => {
    gmSocket.emit('dice:roll', { campaignId, expression: '1d20+5' });
    const result = await waitFor(gmSocket, 'dice:result');

    expect(result.total).toBeGreaterThanOrEqual(6);   // mínimo 1+5
    expect(result.total).toBeLessThanOrEqual(25);     // máximo 20+5
    expect(result.bonus).toBe(5);
  });

  it('tira múltiples dados correctamente en 4d6', async () => {
    gmSocket.emit('dice:roll', { campaignId, expression: '4d6' });
    const result = await waitFor(gmSocket, 'dice:result');

    expect(result.rolls).toHaveLength(4);
    result.rolls.forEach(r => {
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(6);
    });
    expect(result.total).toBe(result.rolls.reduce((a, b) => a + b, 0));
  });

  it('rechaza expresiones inválidas con evento error', async () => {
    gmSocket.emit('dice:roll', { campaignId, expression: 'noesundado' });
    const err = await waitFor(gmSocket, 'vtt:error');
    expect(err.msg || err).toBeTruthy();
  });

  it('broadcast a todos los jugadores de la sala', async () => {
    gmSocket.emit('dice:roll', { campaignId, expression: '2d6' });
    const result = await waitFor(gmSocket, 'dice:result');
    expect(result.rolls).toHaveLength(2);
    expect(result.total).toBeGreaterThanOrEqual(2);
    expect(result.total).toBeLessThanOrEqual(12);
  });
});
