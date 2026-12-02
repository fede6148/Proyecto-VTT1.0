const rateLimit = require('express-rate-limit');

// En tests deshabilitamos el rate limiting para no interferir
const isTest = process.env.NODE_ENV === 'test';

const limiter = (options) => {
  if (isTest) {
    // Middleware no-op en tests
    return (req, res, next) => next();
  }
  return rateLimit({
    standardHeaders: true,
    legacyHeaders:   false,
    ...options,
  });
};

exports.authLimiter = limiter({
  windowMs: 15 * 60 * 1000,
  max:      10,
  message:  { error: 'Too many auth attempts. Try again in 15 minutes.' },
  skipSuccessfulRequests: true,
});

exports.apiLimiter = limiter({
  windowMs: 60 * 1000,
  max:      200,
  message:  { error: 'Too many requests. Please slow down.' },
});

exports.uploadLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  max:      20,
  message:  { error: 'Upload limit reached. Try again in an hour.' },
});

exports.registerLimiter = limiter({
  windowMs: 60 * 60 * 1000,
  max:      5,
  message:  { error: 'Too many accounts created. Try again in an hour.' },
});