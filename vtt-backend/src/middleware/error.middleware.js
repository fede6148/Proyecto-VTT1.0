// ── src/middleware/error.middleware.js ─────────────────────────
/**
 * Manejador global de errores Express.
 * Debe ser el ÚLTIMO middleware registrado en app.js.
 * Captura cualquier error lanzado con next(err) o throw dentro de async.
 */

const logger = require('../utils/logger');

exports.errorHandler = (err, req, res, next) => {
  // Log completo en servidor
  logger.error({
    message: err.message,
    stack:   err.stack,
    path:    req.path,
    method:  req.method,
    userId:  req.user?.id ?? null,
  });

  // Errores de Mongoose: validación
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map(e => e.message);
    return res.status(422).json({ error: 'Validation failed', details: errors });
  }

  // Errores de Mongoose: clave duplicada (unique)
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern ?? {})[0] ?? 'field';
    return res.status(409).json({ error: `${field} already in use` });
  }

  // Errores de Mongoose: ObjectId inválido
  if (err.name === 'CastError' && err.kind === 'ObjectId') {
    return res.status(400).json({ error: 'Invalid ID format' });
  }

  // Errores de Multer: archivo muy grande o tipo inválido
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'File too large' });
  }
  if (err.message?.startsWith('Invalid file type')) {
    return res.status(415).json({ error: err.message });
  }

  // Error genérico con statusCode personalizado
  if (err.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Fallback: 500
  res.status(500).json({
    error: process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message,
  });
};

/**
 * Wrapper para controllers async: evita repetir try/catch en cada handler.
 *
 * Uso: router.get('/', asyncHandler(ctrl.list))
 */
exports.asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

