// ── src/components/table/topbar/InitiativeTool.jsx ───────────
import { useEffect, useMemo, useRef, useState } from 'react';
import { useInitiativeStore } from '@/store/initiative.store';
import { useUiStore } from '@/store/ui.store';
import {
  emitInitiativeNext,
  emitInitiativeEnd,
  emitInitiativeSet,
  emitInitiativeRoll,
  emitInitiativeRollAll,
  emitInitiativeRemove,
  emitInitiativeSkip,
} from '@/socket/emitters';
import styles from '../Toolbar.module.css';

const toInt = (value, fallback = 0) => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : fallback;
};

const hasInitiative = (combatant) => (
  combatant?.initiative !== null &&
  combatant?.initiative !== undefined
);

const getInitiativeModifier = (combatant = {}) => {
  const n = Number(combatant.initiativeBonus ?? 0);
  return Number.isFinite(n) ? n : 0;
};

const getHp = (combatant = {}) => {
  const hp = combatant.hp ?? {};
  const current = Number(hp.current ?? 0);
  const max = Number(hp.max ?? 0);

  return {
    current: Number.isFinite(current) ? current : 0,
    max: Number.isFinite(max) ? max : 0,
  };
};

const isDead = (combatant = {}) => {
  const { current, max } = getHp(combatant);
  const conditions = combatant.conditions ?? [];

  return conditions.includes('dead') || (max > 0 && current <= 0);
};

const hpPercent = (combatant = {}) => {
  const { current, max } = getHp(combatant);

  if (!max || max <= 0) return 0;

  return Math.max(0, Math.min(100, (current / max) * 100));
};

export function InitiativeTool({ campaignId, isGM }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const active = useInitiativeStore(s => s.active);
  const round = useInitiativeStore(s => s.round);
  const currentIdx = useInitiativeStore(s => s.currentIdx);
  const combatants = useInitiativeStore(s => s.combatants);
  const requestCenterCurrentTurn = useUiStore(s => s.requestCenterCurrentTurn);

  useEffect(() => {
    const onPointerDown = (event) => {
      if (!ref.current) return;
      if (!ref.current.contains(event.target)) {
        setOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);

    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  const current = combatants?.[currentIdx] ?? null;

  const missingNpcCount = useMemo(() => {
    return (combatants ?? []).filter(
      c => !c.isPlayer && !hasInitiative(c)
    ).length;
  }, [combatants]);

  const saveEdit = (combatantId) => {
    if (!editing || editing.id !== combatantId) return;

    emitInitiativeSet(
      campaignId,
      combatantId,
      toInt(editing.value, 0)
    );

    setEditing(null);
  };

  const handleNext = (event) => {
    event?.stopPropagation?.();

    if (!active || !isGM) return;

    emitInitiativeNext(campaignId);
  };

  const handleSkip = (event) => {
    event?.stopPropagation?.();

    if (!active || !isGM) return;

    emitInitiativeSkip(campaignId);
  };

  const handleCenterCurrentTurn = (event) => {
    event?.stopPropagation?.();

    if (!active) return;

    requestCenterCurrentTurn();
  };

  const handleEnd = (event) => {
    event?.stopPropagation?.();

    if (!active || !isGM) return;

    const ok = window.confirm('¿Finalizar el combate activo?');

    if (!ok) return;

    emitInitiativeEnd(campaignId);
    setOpen(false);
  };

  const handleRollMissing = () => {
    if (!active || !isGM) return;

    emitInitiativeRollAll(campaignId);
  };

  const handleRemoveCombatant = (combatant) => {
    if (!active || !isGM || !combatant?.id) return;

    const ok = window.confirm(
      `¿Quitar a "${combatant.name}" de la iniciativa? El token no se borrará del mapa.`
    );

    if (!ok) return;

    emitInitiativeRemove(campaignId, combatant.id);
  };

  if (!active) {
    return (
      <div
        ref={ref}
        className={styles.initiativeTool}
      >
        <button
          className={styles.tool}
          onClick={() => setOpen(v => !v)}
          title="No hay combate activo. Inicialo desde Tokens → Encuentros."
        >
          <span className={styles.toolIcon}>⚔</span>
          <span className={styles.toolLabel}>Iniciativa</span>
          <span className={styles.chevron}>{open ? '▴' : '▾'}</span>
        </button>

        {open && (
          <div className={styles.initiativePopover}>
            <div className={styles.initiativeHeader}>
              <strong>⚔ Iniciativa</strong>
            </div>

            <p className={styles.initiativeEmpty}>
              Iniciá el combate desde <strong>Tokens → Encuentros</strong>.
            </p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={styles.initiativeTool}
    >
      <button
        className={`${styles.initiativeCurrentBtn} ${styles.toolActive}`}
        onClick={() => setOpen(v => !v)}
        title="Abrir/cerrar lista de iniciativa"
      >
        <span className={styles.toolIcon}>⚔</span>

        <span className={styles.initiativeCurrentName}>
          {current?.name ?? 'Sin turno'}
        </span>

        <span className={styles.chevron}>
          {open ? '▴' : '▾'}
        </span>
      </button>

      <button
        className={styles.initiativeCenterBtn}
        onClick={handleCenterCurrentTurn}
        title="Centrar cámara en el token del turno actual"
      >
        🎯 Centrar
      </button>

      {isGM && (
        <button
          className={styles.initiativeNextBtn}
          onClick={handleNext}
          title="Siguiente turno"
        >
          ▶ Siguiente
        </button>
      )}

      {isGM && (
        <button
          className={styles.initiativeSkipBtn}
          onClick={handleSkip}
          title="Saltar turno actual"
        >
          ⏭ Saltar
        </button>
      )}

      {isGM && (
        <button
          className={styles.initiativeEndBtn}
          onClick={handleEnd}
          title="Finalizar combate"
        >
          ✕
        </button>
      )}

      {open && (
        <div className={styles.initiativePopover}>
          <div className={styles.initiativeHeader}>
            <div>
              <strong>⚔ Iniciativa</strong>

              <div className={styles.initiativeMeta}>
                <span>Ronda {round}</span>
                <span>{combatants.length} participante(s)</span>
              </div>
            </div>

            {isGM && missingNpcCount > 0 && (
              <button
                className={styles.initiativeRollMissingBtn}
                onClick={handleRollMissing}
                title="Tirar iniciativa para NPC sin valor"
              >
                🎲 Tirar faltantes
              </button>
            )}
          </div>

          <div className={styles.initiativeList}>
            {combatants.map((combatant, index) => {
              const isCurrent = index === currentIdx;
              const dead = isDead(combatant);
              const acted = Boolean(combatant.hasActed) && !isCurrent;
              const initiative = combatant.initiative ?? '';
              const percent = hpPercent(combatant);
              const hp = getHp(combatant);

              return (
                <div
                  key={combatant.id}
                  className={[
                    styles.initiativeRow,
                    isCurrent ? styles.initiativeRowCurrent : '',
                    !isCurrent ? styles.initiativeRowWaiting : '',
                    dead ? styles.initiativeRowDead : '',
                  ].filter(Boolean).join(' ')}
                >
                  <div className={styles.initiativeTurnMark}>
                    {isCurrent ? '▶' : index + 1}
                  </div>

                  <div className={styles.initiativeInfo}>
                    <div className={styles.initiativeNameLine}>
                      <strong>{combatant.name}</strong>

                      {dead && (
                        <span className={styles.initiativeDeadBadge}>
                          HP 0
                        </span>
                      )}

                      {acted && (
                        <span
                          className={styles.initiativePlayerBadge}
                          title="Ya actuó en esta ronda"
                        >
                          Actuó
                        </span>
                      )}

                      {combatant.isPlayer && (
                        <span className={styles.initiativePlayerBadge}>
                          PJ
                        </span>
                      )}

                      {!combatant.isPlayer && (
                        <span className={styles.initiativeNpcBadge}>
                          NPC
                        </span>
                      )}
                    </div>

                    <small>
                      {combatant.encounterName ||
                        combatant.groupName ||
                        (combatant.isPlayer ? 'Jugador' : 'NPC')}
                      {combatant.wave && combatant.wave > 1
                        ? ` · Oleada ${combatant.wave}`
                        : ''}
                    </small>

                    {isGM && hp.max > 0 && (
                      <div
                        className={styles.initiativeHpBar}
                        title={`HP ${hp.current}/${hp.max}`}
                      >
                        <div
                          className={styles.initiativeHpFill}
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {isGM && !hasInitiative(combatant) ? (
                    <button
                      type="button"
                      className={styles.initiativeDiceBtn}
                      onClick={() =>
                        emitInitiativeRoll(
                          campaignId,
                          combatant.id,
                          getInitiativeModifier(combatant)
                        )
                      }
                      title="Tirar iniciativa"
                    >
                      🎲
                    </button>
                  ) : isGM ? (
                    <button
                      type="button"
                      className={styles.initiativeDiceBtn}
                      onClick={() => handleRemoveCombatant(combatant)}
                      title="Quitar de la iniciativa sin borrar el token"
                    >
                      ⊖
                    </button>
                  ) : (
                    <span className={styles.initiativeSpacer} />
                  )}

                  {isGM && editing?.id === combatant.id ? (
                    <input
                      className={styles.initiativeInput}
                      type="number"
                      value={editing.value}
                      onChange={e =>
                        setEditing({
                          id: combatant.id,
                          value: e.target.value,
                        })
                      }
                      onBlur={() => saveEdit(combatant.id)}
                      onKeyDown={e =>
                        e.key === 'Enter' && saveEdit(combatant.id)
                      }
                      autoFocus
                    />
                  ) : (
                    <input
                      className={styles.initiativeInput}
                      type="number"
                      value={initiative}
                      disabled={!isGM}
                      onChange={e =>
                        setEditing({
                          id: combatant.id,
                          value: e.target.value,
                        })
                      }
                      onFocus={() =>
                        isGM &&
                        setEditing({
                          id: combatant.id,
                          value: combatant.initiative ?? 0,
                        })
                      }
                      title={isGM ? 'Editar iniciativa' : 'Iniciativa'}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className={styles.initiativeFooter}>
            <button
              className={styles.initiativeFooterBtn}
              onClick={() => setOpen(false)}
            >
              Minimizar
            </button>

            <button
              className={styles.initiativeFooterBtn}
              onClick={handleCenterCurrentTurn}
            >
              Centrar turno
            </button>

            {isGM && (
              <button
                className={styles.initiativeFooterBtn}
                onClick={handleNext}
              >
                Siguiente
              </button>
            )}

            {isGM && (
              <button
                className={styles.initiativeFooterBtn}
                onClick={handleSkip}
              >
                Saltar
              </button>
            )}

            {isGM && (
              <button
                className={styles.initiativeFooterDanger}
                onClick={handleEnd}
              >
                Finalizar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
