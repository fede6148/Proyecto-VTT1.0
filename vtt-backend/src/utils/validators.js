
// ── src/utils/validators.js ────────────────────────────────────
/**
 * Validadores reutilizables para requests REST.
 * Cada validador devuelve null si pasa, o un string de error si falla.
 */

exports.validateRegister = ({ username, email, password }) => {
  if (!username || username.length < 3) return 'Username must be at least 3 characters';
  if (!/^[a-zA-Z0-9_-]+$/.test(username)) return 'Username: only letters, numbers, _ and -';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Invalid email';
  if (!password || password.length < 8) return 'Password must be at least 8 characters';
  return null;
};

exports.validateCampaign = ({ name }) => {
  if (!name || name.trim().length < 2) return 'Campaign name must be at least 2 characters';
  if (name.length > 80) return 'Campaign name too long (max 80 chars)';
  return null;
};

exports.validateDiceExpression = (expr) => {
  if (!/^(\d*)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/i.test(expr)) {
    return `Invalid dice expression: "${expr}"`;
  }
  return null;
};

/**
 * Middleware factory: valida el body con la función dada.
 * Uso: router.post('/', validate(validators.validateRegister), ctrl.register)
 */
exports.validate = (fn) => (req, res, next) => {
  const error = fn(req.body);
  if (error) return res.status(400).json({ error });
  next();
};