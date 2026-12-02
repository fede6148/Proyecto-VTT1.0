const diceService = require('../services/dice.service');
const DiceRoll    = require('../models/DiceRoll');

module.exports = (io, socket) => {
  socket.on('dice:roll', async ({ campaignId, expression, isPrivate }) => {
    try {
      const result = diceService.roll(expression);
      await DiceRoll.create({
        campaignId, userId: socket.user.id,
        expression, result: result.total, rolls: result.rolls,
      });
      const payload = { user: socket.user.username, ...result };
      if (isPrivate) {
        socket.emit('dice:result', payload);
      } else {
        io.to('campaign:' + campaignId).emit('dice:result', payload);
      }
    } catch (err) {
      socket.emit('vtt:error', { event: 'dice:roll', msg: err.message });
    }
  });
};