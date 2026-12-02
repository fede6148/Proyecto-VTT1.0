
// ── src/components/table/DiceRoller.jsx ───────────────────────
import { useState } from 'react';
import { emitDiceRoll } from '@/socket/emitters';
import styles           from './DiceRoller.module.css';

const QUICK_DICE = ['1d4','1d6','1d8','1d10','1d12','1d20','1d100'];

export function DiceRoller({ campaignId }) {
  const [expr, setExpr]       = useState('');
  const [isPrivate, setPrivate] = useState(false);

  const roll = (expression) => {
    emitDiceRoll(campaignId, expression, isPrivate);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!expr.trim()) return;
    roll(expr.trim());
    setExpr('');
  };

  return (
    <div className={styles.panel}>
      <div className={styles.header}>🎲 Dados</div>

      <div className={styles.quickDice}>
        {QUICK_DICE.map(d => (
          <button key={d} className={styles.dieBtn} onClick={() => roll(d)}>
            {d}
          </button>
        ))}
      </div>

      <form className={styles.customRoll} onSubmit={handleSubmit}>
        <input
          className={styles.input}
          value={expr}
          onChange={e => setExpr(e.target.value)}
          placeholder="2d6+3, 4d6kh3…"
        />
        <button type="submit" className={styles.rollBtn}>Tirar</button>
      </form>

      <label className={styles.privateLabel}>
        <input
          type="checkbox"
          checked={isPrivate}
          onChange={e => setPrivate(e.target.checked)}
        />
        Tirada privada (solo GM)
      </label>
    </div>
  );
}

