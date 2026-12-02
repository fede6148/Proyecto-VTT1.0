// ── src/services/dice.service.js ───────────────────────────────
// Soporta: 2d6, 1d20+5, 4d6kh3 (keep highest), 2d20kl1 (keep lowest), d100
const DICE_REGEX = /^(\d*)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/i;

exports.roll = (expression) => {
  const match = expression.trim().match(DICE_REGEX);
  if (!match) throw new Error(`Invalid expression: ${expression}`);

  const [, qty, faces, keep, keepN, mod] = match;
  const count = parseInt(qty  || '1');
  const sides = parseInt(faces);
  const bonus = parseInt(mod  || '0');

  // Todos los dados tirados (antes de filtrar)
  const allRolls = Array.from({ length: count }, () =>
    Math.floor(Math.random() * sides) + 1
  );

  let kept;
  if (keep) {
    // Ordenar índices para saber cuáles conservar
    const indexed = allRolls.map((v, i) => ({ v, i }));
    indexed.sort((a, b) => keep === 'kh' ? b.v - a.v : a.v - b.v);
    const keptIndices = new Set(indexed.slice(0, parseInt(keepN)).map(x => x.i));
    kept = allRolls.filter((_, i) => keptIndices.has(i));
  } else {
    kept = allRolls;
  }

  const total = kept.reduce((s, n) => s + n, 0) + bonus;

  return {
    expression,
    rolls: allRolls,   // TODOS los dados tirados
    kept,              // solo los que cuentan para el total
    bonus,
    total,
  };
};
