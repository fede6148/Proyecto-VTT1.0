/**
 * logger.js — Winston con logs estructurados
 *
 * Requiere: npm install winston winston-daily-rotate-file
 *
 * En desarrollo:  logs legibles con colores en consola
 * En producción:  logs JSON en archivos rotativos + consola
 * En test:        silencioso
 */

const winston = require('winston');
const path    = require('path');

const { combine, timestamp, printf, colorize, errors, json } = winston.format;
const NODE_ENV = process.env.NODE_ENV ?? 'development';

// ─── Formato desarrollo: legible por humanos ──────────────────

const devFormat = combine(
  colorize({ all: true }),
  timestamp({ format: 'HH:mm:ss' }),
  errors({ stack: true }),
  printf(({ level, message, timestamp, stack, ...meta }) => {
    const metaStr = Object.keys(meta).length
      ? '\n  ' + JSON.stringify(meta, null, 2).replace(/\n/g, '\n  ')
      : '';
    return `${timestamp} ${level}: ${stack ?? message}${metaStr}`;
  })
);

// ─── Formato producción: JSON estructurado ────────────────────

const prodFormat = combine(
  timestamp(),
  errors({ stack: true }),
  json()
);

// ─── Transports ───────────────────────────────────────────────

const transports = [];

if (NODE_ENV === 'test') {
  // Silencioso en tests
  transports.push(new winston.transports.Console({ silent: true }));

} else if (NODE_ENV === 'production') {
  // Consola (para Docker: los logs van a stdout y los recoge el orquestador)
  transports.push(new winston.transports.Console({ format: prodFormat }));

  // Archivos rotativos (opcional si se usa log aggregator externo)
  try {
    const DailyRotateFile = require('winston-daily-rotate-file');

    transports.push(new DailyRotateFile({
      filename:    path.join('logs', 'app-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles:    '14d',    // retener 14 días
      maxSize:     '20m',
      format:      prodFormat,
      level:       'info',
    }));

    transports.push(new DailyRotateFile({
      filename:    path.join('logs', 'error-%DATE%.log'),
      datePattern: 'YYYY-MM-DD',
      maxFiles:    '30d',
      maxSize:     '20m',
      format:      prodFormat,
      level:       'error',
    }));
  } catch {
    // winston-daily-rotate-file no instalado: solo consola
  }

} else {
  // Desarrollo
  transports.push(new winston.transports.Console({ format: devFormat }));
}

// ─── Instancia del logger ─────────────────────────────────────

const logger = winston.createLogger({
  level:            NODE_ENV === 'production' ? 'info' : 'debug',
  transports,
  // No crashear el proceso ante errores no capturados del logger
  exitOnError:      false,
});

// ─── HTTP request logger middleware (reemplaza morgan) ────────

/**
 * Uso en app.js:
 *   const { requestLogger } = require('./utils/logger');
 *   app.use(requestLogger);
 */
exports.requestLogger = (req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const ms      = Date.now() - start;
    const isError = res.statusCode >= 400;

    const logFn = isError ? logger.warn.bind(logger) : logger.info.bind(logger);

    logFn('HTTP', {
      method:     req.method,
      path:       req.path,
      status:     res.statusCode,
      ms,
      ip:         req.ip,
      userId:     req.user?.id ?? null,
      userAgent:  req.headers['user-agent'],
    });
  });

  next();
};

module.exports = logger;
module.exports.requestLogger = exports.requestLogger;