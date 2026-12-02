const { Server }       = require('socket.io');
const { verifyJWT }    = require('../utils/jwt');
const registerHandlers = require('../sockets/index');
const env              = require('./env');

let io;

exports.initSocket = (server) => {
  io = new Server(server, {
    cors: { origin: env.CLIENT_URL, credentials: true },
    pingTimeout:  10000,
    pingInterval: 25000,
  });

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) throw new Error('No token');
      socket.user = verifyJWT(token);
      next();
    } catch (e) {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    console.log('[WS] connected —', socket.user.username, socket.id);
    registerHandlers(socket, io);
  });
};

exports.getIO = () => {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
};