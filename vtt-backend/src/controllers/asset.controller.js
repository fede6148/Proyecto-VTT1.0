const path           = require('path');
const crypto         = require('crypto');
const Asset          = require('../models/Asset');
const storageService = require('../services/storage.service');
const perm           = require('../services/permission.service');

exports.upload = async (req, res) => {
  const { campaignId } = req.params;
  const type = req.query.type || req.body.type || 'other';
  const tags = req.body.tags || [];
  const file = req.file;

  if (!file) return res.status(400).json({ error: 'No file uploaded' });

  const canUpload = await perm.canUploadAsset(req.user.id, campaignId, type);
  if (!canUpload) return res.status(403).json({ error: 'Not allowed' });

  const ext = path.extname(file.originalname).toLowerCase();
  const key = 'campaigns/' + campaignId + '/' + type + '/' + crypto.randomBytes(8).toString('hex') + ext;
  const url = await storageService.upload(file, key);

  const asset = await Asset.create({
    campaignId,
    uploaderId:   req.user.id,
    filename:     path.basename(key),
    originalName: file.originalname,
    mimeType:     file.mimetype,
    sizeBytes:    file.size,
    storageKey:   key,
    url,
    type,
    tags: Array.isArray(tags) ? tags : tags.split(',').map(t => t.trim()),
  });

  res.status(201).json({ asset });
};

exports.list = async (req, res) => {
  const { campaignId } = req.params;
  const { type, tag }  = req.query;

  const isMember = await perm.isMember(req.user.id, campaignId);
  if (!isMember) return res.status(403).json({ error: 'Not a member' });

  const filter = { campaignId };
  if (type) filter.type = type;
  if (tag)  filter.tags = tag;

  const assets = await Asset.find(filter).sort({ createdAt: -1 }).lean();
  res.json({ assets });
};

exports.remove = async (req, res) => {
  const { campaignId, assetId } = req.params;

  const asset = await Asset.findById(assetId);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });

  const isUploader = asset.uploaderId.toString() === req.user.id;
  const isGM       = await perm.isGMOf(req.user.id, campaignId);
  if (!isUploader && !isGM) return res.status(403).json({ error: 'Not allowed' });

  await storageService.delete(asset.storageKey);
  await Asset.findByIdAndDelete(assetId);
  res.json({ message: 'Asset deleted' });
};