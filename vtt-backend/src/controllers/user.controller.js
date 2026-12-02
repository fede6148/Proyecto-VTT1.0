// ── src/controllers/user.controller.js ────────────────────────
/**
 * Endpoints de perfil y configuración del usuario autenticado.
 *
 * GET    /api/users/me              → perfil propio
 * PATCH  /api/users/me              → actualizar username / avatar
 * PATCH  /api/users/me/password     → cambiar contraseña
 * DELETE /api/users/me              → eliminar cuenta
 * GET    /api/users/:userId/public  → perfil público de otro usuario
 */

const bcrypt = require('bcryptjs');
const User   = require('../models/User');
const storageService = require('../services/storage.service');
const path   = require('path');
const crypto = require('crypto');

// ─── Ver perfil propio ─────────────────────────────────────────
exports.getMe = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  res.json({ user: sanitize(user) });
};

// ─── Actualizar perfil ─────────────────────────────────────────
exports.updateMe = async (req, res) => {
  const { username } = req.body;
  const update = {};

  if (username !== undefined) {
    if (username.length < 3) {
      return res.status(400).json({ error: 'Username must be at least 3 characters' });
    }
    const taken = await User.findOne({ username, _id: { $ne: req.user.id } });
    if (taken) return res.status(409).json({ error: 'Username already taken' });
    update.username = username;
  }

  // Si viene un archivo de avatar (procesado por multer antes de llegar aquí)
  if (req.file) {
    const ext = path.extname(req.file.originalname).toLowerCase();
    const key = `avatars/${req.user.id}/${crypto.randomBytes(6).toString('hex')}${ext}`;
    const url = await storageService.upload(req.file, key);

    // Eliminar avatar anterior si existía
    const prev = await User.findById(req.user.id, 'avatarUrl');
    if (prev?.avatarUrl) {
      // Extraer key del storage de la URL anterior (simplificado)
      const oldKey = prev.avatarUrl.split('/uploads/')[1];
      if (oldKey) await storageService.delete(oldKey).catch(() => {});
    }

    update.avatarUrl = url;
  }

  if (Object.keys(update).length === 0) {
    return res.status(400).json({ error: 'Nothing to update' });
  }

  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: update },
    { new: true, runValidators: true }
  );

  res.json({ user: sanitize(user) });
};

// ─── Cambiar contraseña ────────────────────────────────────────
exports.changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'Both currentPassword and newPassword are required' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters' });
  }

  const user = await User.findById(req.user.id).select('+password +refreshTokenHash');
  const valid = await bcrypt.compare(currentPassword, user.password);
  if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });

  user.password         = await bcrypt.hash(newPassword, 12);
  user.refreshTokenHash = null;  // invalidar todas las sesiones activas
  await user.save();

  res.json({ message: 'Password updated. Please log in again.' });
};

// ─── Eliminar cuenta ───────────────────────────────────────────
exports.deleteMe = async (req, res) => {
  const { password } = req.body;

  const user = await User.findById(req.user.id).select('+password');
  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Incorrect password' });

  // Soft approach: marcar como eliminado en vez de borrar físicamente
  // para no romper referencias en campañas históricas.
  await User.findByIdAndUpdate(req.user.id, {
    $set: {
      email:            `deleted_${req.user.id}@void.local`,
      username:         `deleted_${req.user.id}`,
      password:         '',
      refreshTokenHash: null,
      avatarUrl:        null,
    },
  });

  res.json({ message: 'Account deleted' });
};

// ─── Perfil público de otro usuario ───────────────────────────
exports.getPublic = async (req, res) => {
  const user = await User.findById(req.params.userId, 'username avatarUrl createdAt');
  if (!user) return res.status(404).json({ error: 'User not found' });

  res.json({
    user: {
      id:        user._id,
      username:  user.username,
      avatarUrl: user.avatarUrl,
      memberSince: user.createdAt,
    },
  });
};

// ─── Helper ───────────────────────────────────────────────────
const sanitize = (u) => ({
  id:        u._id,
  username:  u.username,
  email:     u.email,
  role:      u.role,
  avatarUrl: u.avatarUrl,
  lastLogin: u.lastLogin,
  createdAt: u.createdAt,
});
