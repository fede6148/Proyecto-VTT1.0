// ── src/sockets/index.js ──────────────────────────────────────
// Sockets relacionados con la campaña, como mapa, tokens, chat, etc.

const mapSocket        = require('./map.socket');
const tokenSocket      = require('./token.socket');
const diceSocket       = require('./dice.socket');
const chatSocket       = require('./chat.socket');
const initiativeSocket = require('./initiative.socket');
const effectsSocket    = require('./effects.socket');
const registerVisionSocket = require('../game/vision/vision.socket');

module.exports = (socket, io) => {
  socket.on('join:campaign', (campaignId, ack) => {
    const prev = [...socket.rooms].filter(r => r.startsWith('campaign:'));
    prev.forEach(r => socket.leave(r));

    socket.join('campaign:' + campaignId);
    socket.campaignId = campaignId;

    socket.emit('joined:campaign', { campaignId });

    if (typeof ack === 'function') ack();
  });

  socket.on('leave:campaign', (campaignId) => {
    socket.leave('campaign:' + campaignId);
    socket.emit('left:campaign', { campaignId });
  });

  mapSocket(io, socket);
  tokenSocket(io, socket);
  diceSocket(io, socket);
  chatSocket(io, socket);
  initiativeSocket(io, socket);
  effectsSocket(io, socket);
  registerVisionSocket(io, socket);

  socket.on('ping', () => {
    socket.emit('pong', { ts: Date.now() });
  });

  socket.on('disconnect', (reason) => {
    console.log('[WS]', socket.user.username, 'disconnected —', reason);
  });
};