const path = require('path');
const fs   = require('fs/promises');

const LOCAL_DIR = path.resolve(process.env.LOCAL_UPLOAD_DIR || 'uploads');

const localUpload = async (file, key) => {
  const dest = path.join(LOCAL_DIR, key);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  await fs.rename(file.path, dest);
  return (process.env.BASE_URL || 'http://localhost:3000') + '/uploads/' + key;
};

const localDelete = async (key) => {
  await fs.unlink(path.join(LOCAL_DIR, key)).catch(() => {});
};

const backend = process.env.STORAGE_BACKEND || 'local';

exports.upload = (file, key) => localUpload(file, key);
exports.delete = (key)       => localDelete(key);