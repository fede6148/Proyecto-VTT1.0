// ── src/components/table/panels/InitiativeTracker.jsx ────────────────
import { useMemo, useState } from 'react';
import { useInitiativeStore } from '@/store/initiative.store';
import {
  emitInitiativeNext,
  emitInitiativeEnd,
  emitInitiativeSet,
  emitInitiativeRoll,
  emitInitiativeRollAll,
} from '@/socket/emitters';
import styles from './InitiativeTracker.module.css';

const panelShellStyle = {
  width: 320,
  maxWidth: 'calc(100vw - 32px)',
};

const currentTurnStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr auto',
  gap: 8,
  alignItems: 'center',
  padding: 10,
  borderRadius: 12,
  border: '1px solid rgba(200,150,60,.32)',
  background: 'rgba(200,150,60,.10)',
};

const mutedStyle = {
  opacity: 0.68,
  fontSize: 12,
};

const tinyBtnStyle = {
  padding: '5px 8px',
  fontSize: 11,
};

const getDexMod = (stats = {}) => {
  const dex =
    stats.dex ??
    stats.dexterity ??
    stats.DEX ??
    stats.Destreza ??
    stats.destreza;

  const n = Number(dex);

  if (!Number.isFinite(n)) return 0;

  return Math.floor((n - 10) / 2);
};

const getInitiativeModifier = (combatant = {}) => {
  const stats = combatant.stats ?? {};
  const direct =
    combatant.initiativeBonus ??
    stats.initiativeBonus ??
    stats.initiative ??
    stats.initBonus;

  if (Number.isFinite(Number(direct))) {
    return Number(direct);
  }

  return getDexMod(stats);
};

export function InitiativeTracker({ campaignId, isGM }) {
  const { active, round, currentIdx, combatants } = useInitiativeStore();
  const [editing, setEditing] = useState(null);
  const [expanded, setExpanded] = useState(false);

  const currentCombatant = combatants?.[currentIdx] ?? null;

  const missingCount = useMemo(() => {
    return (combatants ?? []).filter(
      c => c.initiative === null || c.initiative === undefined
    ).length;
  }, [combatants]);

  const saveEdit = (id) => {
    if (!editing || editing.id !== id) return;

    emitInitiativeSet(
      campaignId,
      id,
      parseInt(editing.value, 10) || 0
    );

    setEditing(null);
  };

  if (!active) {
    return (
      <div className={styles.panel} style={panelShellStyle}>
        <div className={styles.header}>⚔ Iniciativa</div>

        <p className={styles.empty}>
          No hay combate activo.
        </p>

        <p style={{ ...mutedStyle, margin: 0 }}>
          Iniciá un combate desde Tokens → Encuentros.
        </p>
      </div>
    );
  }

  if (!expanded) {
    return (
      <div className={styles.panel} style={panelShellStyle}>
        <div style={currentTurnStyle}>
          <div>
            <strong style={{ display: 'block' }}>
              ⚔ Turno actual
            </strong>

            <span style={{ display: 'block', marginTop: 3 }}>
              {currentCombatant?.name ?? 'Sin combatiente'}
            </span>

            <small style={mutedStyle}>
              Ronda {round} · Init {currentCombatant?.initiative ?? '?'}
            </small>
          </div>

          {isGM && (
            <button
              className={styles.nextBtn}
              onClick={() => emitInitiativeNext(campaignId)}
              title="Pasar al siguiente turno"
            >
              →
            </button>
          )}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: isGM ? '1fr 1fr' : '1fr',
            gap: 6,
            marginTop: 8,
          }}
        >
          <button
            type="button"
            style={tinyBtnStyle}
            onClick={() => setExpanded(true)}
            title="Desplegar la lista completa de participantes"
          >
            Ver lista
          </button>

          {isGM && (
            <button
              type="button"
              style={tinyBtnStyle}
              onClick={() => emitInitiativeEnd(campaignId)}
              title="Finalizar combate"
            >
              Finalizar
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.panel} style={panelShellStyle}>
      <div className={styles.header}>
        <span>⚔ Ronda {round}</span>

        {isGM && (
          <div className={styles.headerActions}>
            {missingCount > 0 && (
              <button
                className={styles.nextBtn}
                onClick={() => emitInitiativeRollAll(campaignId)}
                title="Tirar iniciativa para todos los combatientes sin valor"
              >
                Tirar faltantes
              </button>
            )}

            <button
              className={styles.nextBtn}
              onClick={() => emitInitiativeNext(campaignId)}
              title="Pasar al siguiente turno"
            >
              Siguiente →
            </button>

            <button
              className={styles.endBtn}
              onClick={() => setExpanded(false)}
              title="Cerrar lista y dejar solo el turno actual"
            >
              −
            </button>

            <button
              className={styles.endBtn}
              onClick={() => emitInitiativeEnd(campaignId)}
              title="Finalizar combate"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {currentCombatant && (
        <div style={{ ...currentTurnStyle, marginBottom: 8 }}>
          <div>
            <strong style={{ display: 'block' }}>
              Turno actual
            </strong>

            <span>{currentCombatant.name}</span>
          </div>

          <strong>
            {currentCombatant.initiative ?? '?'}
          </strong>
        </div>
      )}

      <div className={styles.list}>
        {combatants.map((c, i) => {
          const modifier = getInitiativeModifier(c);

          return (
            <div
              key={c.id}
              className={`${styles.combatant} ${i === currentIdx ? styles.active : ''}`}
            >
              <div className={styles.combatantLeft}>
                {i === currentIdx && <span className={styles.arrow}>▶</span>}

                {c.imageUrl && (
                  <img
                    src={c.imageUrl}
                    alt=""
                    style={{
                      width: 24,
                      height: 24,
                      objectFit: 'cover',
                      borderRadius: '50%',
                      border: '1px solid rgba(255,255,255,.18)',
                    }}
                  />
                )}

                <span className={styles.name}>
                  {c.name}
                  {c.wave && c.wave > 1 && (
                    <small style={{ marginLeft: 5, opacity: 0.65 }}>
                      O{c.wave}
                    </small>
                  )}
                </span>
              </div>

              <div className={styles.combatantRight}>
                {c.hp && (
                  <span className={styles.hp}>
                    {c.hp.current}/{c.hp.max}
                  </span>
                )}

                {isGM && (c.initiative === null || c.initiative === undefined) && (
                  <button
                    type="button"
                    style={tinyBtnStyle}
                    onClick={() => emitInitiativeRoll(campaignId, c.id, modifier)}
                    title={`Tirar 1d20 + ${modifier}`}
                  >
                    🎲
                  </button>
                )}

                {isGM && editing?.id === c.id ? (
                  <input
                    className={styles.initInput}
                    value={editing.value}
                    onChange={e => setEditing({ id: c.id, value: e.target.value })}
                    onBlur={() => saveEdit(c.id)}
                    onKeyDown={e => e.key === 'Enter' && saveEdit(c.id)}
                    autoFocus
                  />
                ) : (
                  <span
                    className={styles.init}
                    onClick={() => isGM && setEditing({ id: c.id, value: c.initiative ?? 0 })}
                    title={isGM ? 'Clic para editar iniciativa' : ''}
                  >
                    {c.initiative ?? '?'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
