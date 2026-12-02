const http     = require('http');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const ioc      = require('socket.io-client');
const request  = require('supertest');

let mongod, server, serverUrl, app;

const startServer = async () => {
  // Si ya hay una conexión activa la reutilizamos
  if (mongoose.connection.readyState === 0) {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }

  // Limpiar cache de src/ para obtener instancias frescas de app/socket
  const sep = require('path').sep;
  Object.keys(require.cache).forEach(k => {
    if (k.includes(sep + 'src' + sep)) delete require.cache[k];
  });

  app                  = require('../src/app');
  const { initSocket } = require('../src/config/socket');
  server               = http.createServer(app);
  initSocket(server);
  await new Promise(r => server.listen(0, r));
  serverUrl = 'http://localhost:' + server.address().port;
};

const stopServer = async () => {
  // Solo cerrar el servidor HTTP, mantener mongoose conectado
  // para que la siguiente suite pueda reutilizar la conexión
  if (server) {
    await new Promise(r => server.close(r));
    server = undefined;
  }
  // Limpiar DB entre suites
  await clearDB();
};

// Cerrar todo al finalizar todos los tests de socket
// Esto se llama manualmente desde el último afterAll
const teardown = async () => {
  try { await mongoose.disconnect(); } catch (_) {}
  try { if (mongod) { await mongod.stop(); mongod = undefined; } } catch (_) {}
};

const clearDB = async () => {
  if (mongoose.connection.readyState !== 1) return;
  for (const col of Object.values(mongoose.connection.collections))
    await col.deleteMany({});
};

const registerUser = async (data) => {
  const payload = Object.assign(
    { username: 'testuser', email: 'test@test.com', password: 'password123' },
    data || {}
  );
  const res = await request(app).post('/api/auth/register').send(payload);
  if (!res.body.accessToken)
    throw new Error('registerUser failed: ' + JSON.stringify(res.body));
  return res.body;
};

const createCampaign = async (token, data) => {
  const res = await request(app)
    .post('/api/campaigns')
    .set('Authorization', 'Bearer ' + token)
    .send(Object.assign({ name: 'Test Campaign' }, data || {}));
  if (!res.body.campaign)
    throw new Error('createCampaign failed: ' + JSON.stringify(res.body));
  return res.body.campaign;
};

const connectClient = (token) =>
  new Promise((resolve, reject) => {
    const s = ioc(serverUrl, {
      auth: { token }, transports: ['websocket'],
      reconnection: false, forceNew: true,
    });
    const t = setTimeout(() => { s.disconnect(); reject(new Error('connect timeout')); }, 5000);
    s.once('connect',       () => { clearTimeout(t); resolve(s); });
    s.once('connect_error', e  => { clearTimeout(t); reject(e); });
  });

const connectAndJoin = async (token, campaignId) => {
  const s = await connectClient(token);
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('join timeout')), 3000);
    s.emit('join:campaign', campaignId);
    s.once('joined:campaign', () => { clearTimeout(t); resolve(); });
  });
  return s;
};

const waitFor = (socket, event, ms) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('Timeout: ' + event)), ms || 4000);
    socket.once(event, d => { clearTimeout(t); resolve(d); });
  });

const getApp = () => app;

module.exports = {
  startServer, stopServer, getApp, teardown, clearDB,
  registerUser, createCampaign,
  connectClient, connectAndJoin, waitFor,
};