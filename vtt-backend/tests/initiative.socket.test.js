// ── tests/initiative.socket.test.js ───────────────────────────
const request = require('supertest');
const app     = require('../src/app');
const setup   = require('./socket.setup');

beforeAll(setup.startServer);
afterAll(async () => { await setup.stopServer(); await setup.teardown(); });
afterEach(setup.clearDB);

// Combatientes de ejemplo
const makeCombatants = () => [
  { id: 'token-1', name: 'Aragorn',  hp: { current: 40, max: 40 }, isPlayer: true  },
  { id: 'token-2', name: 'Goblin',   hp: { current: 10, max: 10 }, isPlayer: false },
  { id: 'token-3', name: 'Legolas',  hp: { current: 35, max: 35 }, isPlayer: true  },
];

describe('Initiative Socket', () => {
  let gmSocket, playerSocket, campaignId, gmToken, playerToken;

  beforeEach(async () => {
    ({ accessToken: gmToken }     = await setup.registerUser({ username: 'gmuser',     email: 'gm@t.com' }));
    ({ accessToken: playerToken } = await setup.registerUser({ username: 'player1', email: 'pl@t.com' }));

    const campaign = await setup.createCampaign(gmToken);
    campaignId = campaign._id;

    await request(app)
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

  // ── Iniciar combate ──────────────────────────────────────────
  it('el GM inicia el combate y todos reciben el estado', async () => {
    gmSocket.emit('initiative:start', {
      campaignId,
      combatants: makeCombatants(),
    });

    const [stateGM, statePlayer] = await Promise.all([
      setup.waitFor(gmSocket,     'initiative:state'),
      setup.waitFor(playerSocket, 'initiative:state'),
    ]);

    expect(stateGM.combatants).toHaveLength(3);
    expect(stateGM.round).toBe(1);
    expect(stateGM.active).toBe(true);
    expect(statePlayer.combatants).toHaveLength(3);
  });

  it('un jugador NO puede iniciar combate', async () => {
    playerSocket.emit('initiative:start', {
      campaignId,
      combatants: makeCombatants(),
    });
    const err = await setup.waitFor(playerSocket, 'vtt:error');
    expect(err.msg || err).toBeTruthy();
  });

  // ── Tirar iniciativa ─────────────────────────────────────────
  it('asigna iniciativa y reordena al tirar', async () => {
    gmSocket.emit('initiative:start', { campaignId, combatants: makeCombatants() });
    await setup.waitFor(gmSocket, 'initiative:state');

    // GM asigna iniciativas manualmente para resultados deterministas
    gmSocket.emit('initiative:set', { campaignId, combatantId: 'token-1', value: 18 });
    await setup.waitFor(gmSocket, 'initiative:state');

    gmSocket.emit('initiative:set', { campaignId, combatantId: 'token-2', value: 5  });
    await setup.waitFor(gmSocket, 'initiative:state');

    gmSocket.emit('initiative:set', { campaignId, combatantId: 'token-3', value: 12 });
    const state = await setup.waitFor(gmSocket, 'initiative:state');

    // Verificar orden: 18 → 12 → 5
    expect(state.combatants[0].id).toBe('token-1');
    expect(state.combatants[1].id).toBe('token-3');
    expect(state.combatants[2].id).toBe('token-2');
  });

  // ── Avanzar turno ────────────────────────────────────────────
  it('avanza el turno correctamente', async () => {
    gmSocket.emit('initiative:start', { campaignId, combatants: makeCombatants() });
    await setup.waitFor(gmSocket, 'initiative:state');

    // Asignar iniciativas
    for (const [id, val] of [['token-1', 15], ['token-2', 10], ['token-3', 20]]) {
      gmSocket.emit('initiative:set', { campaignId, combatantId: id, value: val });
      await setup.waitFor(gmSocket, 'initiative:state');
    }

    // Avanzar al siguiente turno
    gmSocket.emit('initiative:next', { campaignId });
    const turnEvent = await setup.waitFor(gmSocket, 'initiative:turn');

    // El segundo en la lista (iniciativa 15) debe tener el turno
    expect(turnEvent.combatant.id).toBe('token-1');
  });

  it('nuevo round cuando todos han actuado', async () => {
    const combatants = [
      { id: 'a', name: 'A', hp: { current: 10, max: 10 }, isPlayer: true },
      { id: 'b', name: 'B', hp: { current: 10, max: 10 }, isPlayer: true },
    ];

    gmSocket.emit('initiative:start', { campaignId, combatants });
    await setup.waitFor(gmSocket, 'initiative:state');

    // Avanzar 2 veces (un round completo de 2 combatientes)
    gmSocket.emit('initiative:next', { campaignId });
    await setup.waitFor(gmSocket, 'initiative:turn');

    gmSocket.emit('initiative:next', { campaignId });
    const state = await setup.waitFor(gmSocket, 'initiative:state');

    expect(state.round).toBe(2);
  });

  // ── Añadir / eliminar combatiente ────────────────────────────
  it('el GM puede añadir un combatiente durante el combate', async () => {
    gmSocket.emit('initiative:start', { campaignId, combatants: makeCombatants() });
    await setup.waitFor(gmSocket, 'initiative:state');

    gmSocket.emit('initiative:add', {
      campaignId,
      combatant: { id: 'token-4', name: 'Troll', hp: { current: 60, max: 60 }, isPlayer: false, initiative: 8 },
    });
    const state = await setup.waitFor(gmSocket, 'initiative:state');

    expect(state.combatants).toHaveLength(4);
    expect(state.combatants.find(c => c.id === 'token-4')).toBeTruthy();
  });

  it('el GM puede eliminar un combatiente', async () => {
    gmSocket.emit('initiative:start', { campaignId, combatants: makeCombatants() });
    await setup.waitFor(gmSocket, 'initiative:state');

    gmSocket.emit('initiative:remove', { campaignId, combatantId: 'token-2' });
    const state = await setup.waitFor(gmSocket, 'initiative:state');

    expect(state.combatants).toHaveLength(2);
    expect(state.combatants.find(c => c.id === 'token-2')).toBeUndefined();
  });

  // ── Sincronización ───────────────────────────────────────────
  it('un cliente reconectado recibe el estado actual', async () => {
    gmSocket.emit('initiative:start', { campaignId, combatants: makeCombatants() });
    await setup.waitFor(gmSocket, 'initiative:state');

    // Simular reconexión pidiendo sync
    playerSocket.emit('initiative:sync', { campaignId });
    const state = await setup.waitFor(playerSocket, 'initiative:state');

    expect(state.combatants).toHaveLength(3);
    expect(state.active).toBe(true);
  });

  // ── Terminar combate ─────────────────────────────────────────
  it('el GM termina el combate y se notifica a todos', async () => {
    gmSocket.emit('initiative:start', { campaignId, combatants: makeCombatants() });
    await setup.waitFor(gmSocket, 'initiative:state');

    gmSocket.emit('initiative:end', { campaignId });

    const [endGM, endPlayer] = await Promise.all([
      setup.waitFor(gmSocket,     'initiative:ended'),
      setup.waitFor(playerSocket, 'initiative:ended'),
    ]);

    expect(endGM === undefined || endGM !== null).toBe(true);
    expect(endPlayer === undefined || endPlayer !== null).toBe(true);
  });
});