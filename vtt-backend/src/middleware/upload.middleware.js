const multer = require('multer');
const path   = require('path');
const crypto = require('crypto');
const os     = require('os');

const ALLOWED_MIME = {
  map:     ['image/jpeg', 'image/png', 'image/webp'],
  token:   ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  handout: ['image/jpeg', 'image/png', 'application/pdf'],
  audio:   ['audio/mpeg', 'audio/ogg', 'audio/wav'],
  other:   ['image/jpeg', 'image/png', 'image/webp'],
};

const MAX_SIZE = {
  map:     20 * 1024 * 1024,
  token:    2 * 1024 * 1024,
  handout: 10 * 1024 * 1024,
  audio:   30 * 1024 * 1024,
  other:    5 * 1024 * 1024,
};

const storage = multer.diskStorage({
  // os.tmpdir() devuelve el directorio temporal correcto en cada OS:
  //   Windows → C:\Users\usuario\AppData\Local\Temp
  //   Linux/Mac → /tmp
  destination: (req, file, cb) => cb(null, os.tmpdir()),
  filename:    (req, file, cb) => {
    const rand = crypto.randomBytes(8).toString('hex');
    cb(null, rand + path.extname(file.originalname));
  },
});

exports.upload = (assetType) => {
  assetType = assetType || 'other';
  return multer({
    storage,
    limits:     { fileSize: MAX_SIZE[assetType] || MAX_SIZE.other },
    fileFilter: (req, file, cb) => {
      const allowed = ALLOWED_MIME[assetType] || ALLOWED_MIME.other;
      if (allowed.includes(file.mimetype)) return cb(null, true);
      cb(new Error('Invalid file type for asset type: ' + assetType));
    },
  }).single('file');
};