const Token = require('../models/token');
const perm  = require('../services/permission.service');

const VALID_CONDITIONS = new Set([
  'blinded','charmed','deafened','exhaustion','frightened','grappled',
  'incapacitated','invisible','paralyzed','petrified','poisoned','prone',
  'restrained','stunned','unconscious','dying','dead',
]);

const VALID_VISUALS = new Set([
  'explosion','magic_missile','fog_cloud','fireball','lightning','healing','darkness',
]);

module.exports = (io, socket) => {
  const { user } = socket;
  const isGM = () => user.role === 'gm';

  socket.on('effect:condition:add', async ({ campaignId, tokenId, condition }) => {
    if (!VALID_CONDITIONS.has(condition))
      return socket.emit('error', { msg: 'Unknown condition: ' + condition });
    const canMove = await perm.canMoveToken(user.id, campaignId, tokenId);
    if (!canMove) return socket.emit('error', { msg: 'Not allowed' });
    const token = await Token.findByIdAndUpdate(
      tokenId, { $addToSet: { conditions: condition } }, { new: true, select: 'conditions' }
    );
    io.to('campaign:' + campaignId).emit('effect:condition:updated', { tokenId, conditions: token.conditions });
  });

  socket.on('effect:condition:remove', async ({ campaignId, tokenId, condition }) => {
    const canMove = await perm.canMoveToken(user.id, campaignId, tokenId);
    if (!canMove) return socket.emit('error', { msg: 'Not allowed' });
    const token = await Token.findByIdAndUpdate(
      tokenId, { $pull: { conditions: condition } }, { new: true, select: 'conditions' }
    );
    io.to('campaign:' + campaignId).emit('effect:condition:updated', { tokenId, conditions: token.conditions });
  });

  socket.on('effect:audio:play', ({ campaignId, url, volume, loop, fadeIn }) => {
    if (!isGM()) return socket.emit('error', { msg: 'GM only' });
    socket.to('campaign:' + campaignId).emit('effect:audio:play', {
      url, volume: volume || 0.8, loop: loop !== false, fadeIn: fadeIn || 2,
    });
  });

  socket.on('effect:audio:stop', ({ campaignId, fadeOut }) => {
    if (!isGM()) return;
    socket.to('campaign:' + campaignId).emit('effect:audio:stop', { fadeOut: fadeOut || 2 });
  });

  socket.on('effect:visual:trigger', ({ campaignId, type, col, row, radius, duration }) => {
    if (!isGM()) return socket.emit('error', { msg: 'GM only' });
    if (!VALID_VISUALS.has(type)) return socket.emit('error', { msg: 'Unknown effect: ' + type });
    io.to('campaign:' + campaignId).emit('effect:visual:triggered', {
      type, col, row, radius: radius || 3, duration: duration || 1500,
    });
  });

  socket.on('effect:ping', ({ campaignId, col, row }) => {
    io.to('campaign:' + campaignId).emit('effect:ping', {
      col, row, username: user.username, ts: Date.now(),
    });
  });
};