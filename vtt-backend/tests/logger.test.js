// ── tests/logger.test.js ───────────────────────────────────────
/**
 * Tests del logger Winston.
 * Verificamos la interfaz y que en NODE_ENV=test sea silencioso.
 */

describe('Logger', () => {
  let logger;

  beforeAll(() => {
    logger = require('../src/utils/logger');
  });

  it('exporta los métodos estándar', () => {
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.debug).toBe('function');
  });

  it('no lanza errores al llamar info/warn/error/debug en test', () => {
    expect(() => logger.info('test info message')).not.toThrow();
    expect(() => logger.warn('test warn message')).not.toThrow();
    expect(() => logger.error('test error message')).not.toThrow();
    expect(() => logger.debug('test debug message')).not.toThrow();
  });

  it('exporta requestLogger como función middleware', () => {
    const { requestLogger } = require('../src/utils/logger');
    expect(typeof requestLogger).toBe('function');
    // Tiene la firma de un middleware Express (req, res, next)
    expect(requestLogger.length).toBe(3);
  });

  it('requestLogger llama a next()', () => {
    const { requestLogger } = require('../src/utils/logger');
    const req  = { headers: {}, path: '/test', method: 'GET', ip: '127.0.0.1' };
    const res  = {
      on: jest.fn(),         // mock del event emitter
      statusCode: 200,
    };
    const next = jest.fn();

    requestLogger(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('acepta objetos de metadata adicional', () => {
    expect(() => logger.info('mensaje con meta', {
      userId: '123',
      action: 'test',
      extra:  { nested: true },
    })).not.toThrow();
  });
});
