const ChatMessage       = require('../models/ChatMessage');
const permissionService = require('../services/permission.service');

const userSockets = new Map();

module.exports = (io, socket) => {
  const { user } = socket;

  if (!userSockets.has(user.id)) userSockets.set(user.id, new Set());
  userSockets.get(user.id).add(socket.id);

  socket.on('disconnect', () => {
    const s = userSockets.get(user.id);
    if (s) s.delete(socket.id);
  });

  socket.on('chat:message', async ({ campaignId, content, characterId, characterName }) => {
    if (!content || !content.trim()) return;
    const isMember = await permissionService.isMember(user.id, campaignId);
    if (!isMember) return socket.emit('error', { msg: 'Not a member' });
    const { type, text } = parseCommand(content.trim());
    const msg = await ChatMessage.create({
      campaignId, senderId: user.id, senderName: user.username,
      type, content: text,
      characterId: characterId || null,
      characterName: characterName || null,
    });
    io.to('campaign:' + campaignId).emit('chat:message', serialize(msg));
  });

  socket.on('chat:whisper', async ({ campaignId, recipientId, recipientName, content }) => {
    if (!content || !content.trim()) return;
    const [isMember, isRecipMember] = await Promise.all([
      permissionService.isMember(user.id, campaignId),
      permissionService.isMember(recipientId, campaignId),
    ]);
    if (!isMember || !isRecipMember)
      return socket.emit('error', { msg: 'Both users must be campaign members' });
    const msg = await ChatMessage.create({
      campaignId, senderId: user.id, senderName: user.username,
      type: 'whisper', content: content.trim(),
      recipientId, recipientName,
    });
    const payload = serialize(msg);
    socket.emit('chat:whisper', payload);
    const recipSockets = userSockets.get(recipientId.toString());
    if (recipSockets) {
      for (const sid of recipSockets) io.to(sid).emit('chat:whisper', payload);
    }
  });

  socket.on('chat:history', async ({ campaignId, before, limit }) => {
    limit = Math.min(limit || 40, 100);
    const isMember = await permissionService.isMember(user.id, campaignId);
    if (!isMember) return;
    const isGM = await permissionService.isGMOf(user.id, campaignId);
    const query = { campaignId, isDeleted: false };
    if (!isGM) {
      query['$or'] = [
        { type: { $ne: 'whisper' } },
        { senderId: user.id },
        { recipientId: user.id },
      ];
    }
    if (before) query.createdAt = { $lt: new Date(before) };
    const messages = await ChatMessage.find(query)
      .sort({ createdAt: -1 }).limit(limit).lean();
    socket.emit('chat:history', {
      messages: messages.reverse().map(serialize),
      hasMore: messages.length === limit,
    });
  });

  socket.on('chat:delete', async ({ campaignId, messageId }) => {
    const isGM = await permissionService.isGMOf(user.id, campaignId);
    if (!isGM) return socket.emit('error', { msg: 'GM only' });
    await ChatMessage.findByIdAndUpdate(messageId, { isDeleted: true });
    io.to('campaign:' + campaignId).emit('chat:deleted', { messageId });
  });
};

const parseCommand = (raw) => {
  if (raw.startsWith('/say '))  return { type: 'ic',    text: raw.slice(5).trim() };
  if (raw.startsWith('/me '))   return { type: 'emote', text: raw.slice(4).trim() };
  return { type: 'ooc', text: raw };
};

const serialize = (msg) => ({
  id:            msg._id,
  type:          msg.type,
  content:       msg.content,
  senderName:    msg.senderName,
  characterName: msg.characterName || null,
  recipientName: msg.recipientName || null,
  metadata:      msg.metadata || null,
  createdAt:     msg.createdAt,
});