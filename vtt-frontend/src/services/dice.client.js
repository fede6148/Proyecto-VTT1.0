// ── src/services/dice.client.js ────────────────────────────────
// Mirror del dice.service.js del backend, para preview local.
// Usa crypto.getRandomValues() para mayor entropía que Math.random().

const DICE_REGEX = /^(\d*)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/i;

/** Lanza un entero uniformemente distribuido en [1, sides] */
function randomInt(sides) {
  // Buffer de 4 bytes → uint32 → módulo con rechazo para distribución uniforme
  const max = Math.floor(0x100000000 / sides) * sides;
  const buf = new Uint32Array(1);
  let val;
  do {
    crypto.getRandomValues(buf);
    val = buf[0];
  } while (val >= max);
  return (val % sides) + 1;
}

/**
 * Evalúa una expresión de dados.
 * @param {string} expression  Ej: "2d6+3", "4d6kh3", "1d20"
 * @returns {{ expression, rolls, kept, bonus, total, mode }}
 */
export function rollDice(expression) {
  const match = expression.trim().match(DICE_REGEX);
  if (!match) throw new Error(`Expresión inválida: ${expression}`);

  const [, qty, faces, keep, keepN, mod] = match;
  const count = parseInt(qty  || '1');
  const sides = parseInt(faces);
  const bonus = parseInt(mod  || '0');

  const rolls = Array.from({ length: count }, () => randomInt(sides));

  let kept = [...rolls];
  if (keep) {
    const sorted = [...rolls].sort((a, b) => keep.toLowerCase() === 'kh' ? b - a : a - b);
    kept = sorted.slice(0, parseInt(keepN));
  }

  const total = kept.reduce((s, n) => s + n, 0) + bonus;

  return {
    expression,
    rolls,   // todos los dados lanzados
    kept,    // dados que cuentan (tras kh/kl)
    bonus,
    total,
  };
}

/**
 * Construye la expresión para ventaja/desventaja.
 * D&D 5e: ventaja = 2d20kh1, desventaja = 2d20kl1
 */
export function buildExpression(cantidad, dado, mode) {
  const base = `${cantidad}${dado}`;
  if (mode === 'ventaja')    return `${cantidad * 2}${dado}kh${cantidad}`;
  if (mode === 'desventaja') return `${cantidad * 2}${dado}kl${cantidad}`;
  return base;
}
