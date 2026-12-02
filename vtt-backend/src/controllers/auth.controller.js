const bcrypt       = require('bcryptjs');
const crypto       = require('crypto');
const User         = require('../models/User');
const { signAccessToken, signRefreshToken, verifyRefreshToken } = require('../utils/jwt');

// SHA-256 del token: evita el límite de 72 bytes de bcrypt
const hashToken = (token) =>
  crypto.createHash('sha256').update(token).digest('hex');

exports.register = async (req, res) => {
  const { username, email, password } = req.body;

  const exists = await User.findOne({ $or: [{ email }, { username }] });
  if (exists) return res.status(409).json({ error: 'Email or username already taken' });

  const hash = await bcrypt.hash(password, 12);
  const user = await User.create({ username, email, password: hash });

  const accessToken  = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  await User.findByIdAndUpdate(user._id, { refreshTokenHash: hashToken(refreshToken) });

  res.status(201).json({ user: sanitize(user), accessToken, refreshToken });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password +refreshTokenHash');
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

  const accessToken  = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  await User.findByIdAndUpdate(user._id, {
    refreshTokenHash: hashToken(refreshToken),
    lastLogin: new Date(),
  });

  res.json({ user: sanitize(user), accessToken, refreshToken });
};

exports.refresh = async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired refresh token' });
  }

  const user = await User.findById(payload.id).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash)
    return res.status(401).json({ error: 'Session not found' });

  // Comparar SHA-256: exacto, sin límite de longitud
  const match = hashToken(refreshToken) === user.refreshTokenHash;
  if (!match) {
    await User.findByIdAndUpdate(payload.id, { refreshTokenHash: null });
    return res.status(401).json({ error: 'Token reuse detected' });
  }

  const newAccessToken  = signAccessToken(user);
  const newRefreshToken = signRefreshToken(user);

  await User.findByIdAndUpdate(payload.id, { refreshTokenHash: hashToken(newRefreshToken) });

  res.json({ accessToken: newAccessToken, refreshToken: newRefreshToken });
};

exports.logout = async (req, res) => {
  await User.findByIdAndUpdate(req.user.id, { refreshTokenHash: null });
  res.json({ message: 'Logged out' });
};

exports.me = async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: sanitize(user) });
};

const sanitize = (user) => ({
  id:        user._id,
  username:  user.username,
  email:     user.email,
  role:      user.role,
  avatarUrl: user.avatarUrl,
  lastLogin: user.lastLogin,
});