// ── src/controllers/campaign.controller.js ────────────────────
const crypto   = require('crypto');
const Campaign = require('../models/Campaign');
const perm     = require('../services/permission.service');

const MEMBER_POPULATE = {
  path: 'members.userId',
  select: 'username email avatarUrl role',
};

const populateMembers = (query) => query.populate(MEMBER_POPULATE);

const isSameId = (a, b) => String(a ?? '') === String(b ?? '');

// ─── Crear campaña ─────────────────────────────────────────────
exports.create = async (req, res) => {
  const { name, description, system, settings } = req.body;

  const campaign = await Campaign.create({
    name,
    description,
    system,
    settings,
    inviteCode: crypto.randomBytes(3).toString('hex').toUpperCase(),
    members: [{
      userId:   req.user.id,
      username: req.user.username,
      role:     'owner',
    }],
  });

  const populated = await populateMembers(
    Campaign.findById(campaign._id)
  ).lean();

  res.status(201).json({ campaign: populated });
};

// ─── Listar campañas del usuario ───────────────────────────────
exports.list = async (req, res) => {
  const campaigns = await populateMembers(
    Campaign.find({
      'members.userId': req.user.id,
      isArchived: false,
    }).select('-sessions')
  ).lean();

  res.json({ campaigns });
};

// ─── Obtener una campaña ───────────────────────────────────────
exports.getOne = async (req, res) => {
  const campaign = await populateMembers(
    Campaign.findById(req.params.campaignId)
  ).lean();

  if (!campaign) {
    return res.status(404).json({ error: 'Campaign not found' });
  }

  const isMember = campaign.members.some((m) => {
    const uid = m.userId?._id ?? m.userId;
    return isSameId(uid, req.user.id);
  });

  if (!isMember) {
    return res.status(403).json({ error: 'Access denied' });
  }

  res.json({ campaign });
};

// ─── Actualizar campaña ────────────────────────────────────────
exports.update = async (req, res) => {
  const { campaignId } = req.params;

  const canAdmin = await perm.canAdminCampaign(req.user.id, campaignId);
  if (!canAdmin) {
    return res.status(403).json({ error: 'Owner only' });
  }

  const { name, description, coverUrl, settings } = req.body;
  const update = {};

  if (name        !== undefined) update.name        = name;
  if (description !== undefined) update.description = description;
  if (coverUrl    !== undefined) update.coverUrl    = coverUrl;

  if (settings !== undefined) {
    Object.entries(settings).forEach(([key, value]) => {
      update[`settings.${key}`] = value;
    });
  }

  const campaign = await populateMembers(
    Campaign.findByIdAndUpdate(
      campaignId,
      { $set: update },
      { new: true }
    )
  ).lean();

  res.json({ campaign });
};

// ─── Unirse por código de invitación ──────────────────────────
exports.join = async (req, res) => {
  const { inviteCode } = req.body;

  const campaign = await Campaign.findOne({ inviteCode, isArchived: false });
  if (!campaign) {
    return res.status(404).json({ error: 'Invalid invite code' });
  }

  const alreadyMember = campaign.members.some((m) =>
    isSameId(m.userId, req.user.id)
  );

  if (alreadyMember) {
    return res.status(409).json({ error: 'Already a member' });
  }

  if (campaign.members.length >= campaign.settings.maxPlayers) {
    return res.status(409).json({ error: 'Campaign is full' });
  }

  campaign.members.push({
    userId:   req.user.id,
    username: req.user.username,
    role:     'player',
  });

  await campaign.save();

  const populated = await populateMembers(
    Campaign.findById(campaign._id)
  ).lean();

  res.json({ campaign: populated });
};

// ─── Expulsar miembro / salir ──────────────────────────────────
exports.removeMember = async (req, res) => {
  const { campaignId, userId } = req.params;

  const isSelf = isSameId(userId, req.user.id);
  const canAdmin = await perm.canAdminCampaign(req.user.id, campaignId);

  if (!isSelf && !canAdmin) {
    return res.status(403).json({ error: 'Not allowed' });
  }

  await Campaign.findByIdAndUpdate(campaignId, {
    $pull: { members: { userId } },
  });

  res.json({ message: 'Member removed' });
};

// ─── Regenerar código de invitación ───────────────────────────
exports.regenerateInvite = async (req, res) => {
  const { campaignId } = req.params;

  const canAdmin = await perm.canAdminCampaign(req.user.id, campaignId);
  if (!canAdmin) {
    return res.status(403).json({ error: 'Owner only' });
  }

  const inviteCode = crypto.randomBytes(3).toString('hex').toUpperCase();

  const campaign = await Campaign.findByIdAndUpdate(
    campaignId,
    { $set: { inviteCode } },
    { new: true }
  );

  res.json({ inviteCode: campaign.inviteCode });
};

// ─── Archivar campaña ──────────────────────────────────────────
exports.archive = async (req, res) => {
  const { campaignId } = req.params;

  const canAdmin = await perm.canAdminCampaign(req.user.id, campaignId);
  if (!canAdmin) {
    return res.status(403).json({ error: 'Owner only' });
  }

  await Campaign.findByIdAndUpdate(campaignId, {
    $set: { isArchived: true },
  });

  res.json({ message: 'Campaign archived' });
};

// ─── Registrar sesión ──────────────────────────────────────────
exports.addSession = async (req, res) => {
  const { campaignId } = req.params;

  const canAdmin = await perm.isGMOf(req.user.id, campaignId);
  if (!canAdmin) {
    return res.status(403).json({ error: 'GM only' });
  }

  const { date, summary, xpAwarded } = req.body;

  const campaign = await Campaign.findByIdAndUpdate(
    campaignId,
    {
      $push: {
        sessions: {
          date,
          summary,
          xpAwarded,
        },
      },
    },
    {
      new: true,
      select: 'sessions',
    }
  );

  res.json({ session: campaign.sessions.at(-1) });
};