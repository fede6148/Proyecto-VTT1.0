const jwt    = require('jsonwebtoken');
const crypto = require('crypto');

const ACCESS_SECRET  = process.env.JWT_ACCESS_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

exports.signAccessToken = (user) =>
  jwt.sign(
    { id: user._id, username: user.username, role: user.role },
    ACCESS_SECRET,
    { expiresIn: '15m', jwtid: crypto.randomBytes(8).toString('hex') }
  );

exports.signRefreshToken = (user) =>
  jwt.sign(
    { id: user._id },
    REFRESH_SECRET,
    { expiresIn: '7d', jwtid: crypto.randomBytes(8).toString('hex') }
  );

exports.verifyJWT = (token) =>
  jwt.verify(token, ACCESS_SECRET);

exports.verifyRefreshToken = (token) =>
  jwt.verify(token, REFRESH_SECRET);