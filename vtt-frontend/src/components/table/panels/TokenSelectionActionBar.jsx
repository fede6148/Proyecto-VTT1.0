// ── src/components/table/panels/TokenSelectionActionBar.jsx ─────
import { useEffect, useMemo, useRef, useState } from 'react';
import { useMapStore } from '@/store/map.store';
import { useInitiativeStore } from '@/store/initiative.store';
import {
  emitConditionAdd,
  emitConditionRemove,
  emitInitiativeAdd,
  emitInitiativeRemove,
  emitTokenDelete,
  emitTokenUpdate,
} from '@/socket/emitters';
import styles from '../Toolbar.module.css';

const GROUP_CONDITIONS = [
  { id: 'dead', label: 'Muerto', icon: '☠' },
  { id: 'prone', label: 'Derribado', icon: '⬇' },
  { id: 'stunned', label: 'Aturdido', icon: '💫' },
  { id: 'restrained', label: 'Restringido', icon: '⛓' },
  { id: 'invisible', label: 'Invisible', icon: '👻' },
  { id: 'poisoned', label: 'Envenenado', icon: '☣' },
];

export function TokenSelectionActionBar({
  campaignId,
  isGM = false,
  onCenterSelection,
}) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);

  const selectedTokenIds = useMapStore((s) => s.selectedTokenIds ?? []);
  const tokens = useMapStore((s) => s.tokens ?? {});

  const initiativeActive = useInitiativeStore((s) => s.active);
  const combatants = useInitiativeStore((s) => s.combatants ?? []);

  const activeCombatantIds = useMemo(() => {
    return new Set(
      (combatants ?? [])
        .flatMap((combatant) => [
          combatant?.id,
          combatant?.tokenId,
        ])
        .map(id => String(id ?? ''))
        .filter(Boolean)
    );
  }, [combatants]);

  const selectedTokens = useMemo(() => {
    return (selectedTokenIds ?? [])
      .map((id) => tokens[String(id)])
      .filter(Boolean);
  }, [selectedTokenIds, tokens]);

  const selectedCount = selectedTokens.length;

  useEffect(() => {
    if (!open) return;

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
  }, [open]);

  useEffect(() => {
    if (selectedCount < 2) {
      setOpen(false);
    }
  }, [selectedCount]);

  if (selectedCount < 2) return null;

  const hiddenCount = selectedTokens.filter(t => t.isVisible === false).length;
  const visibleCount = selectedCount - hiddenCount;

  const tokensNotInInitiative = selectedTokens.filter((token) => {
    const tokenId = String(token?._id ?? token?.id ?? '');
    return tokenId && !activeCombatantIds.has(tokenId);
  });

  const tokensInInitiative = selectedTokens.filter((token) => {
    const tokenId = String(token?._id ?? token?.id ?? '');
    return tokenId && activeCombatantIds.has(tokenId);
  });

  const handleClear = () => {
    useMapStore.getState().clearTokenSelection?.();
    setOpen(false);
  };

  const handleCenter = () => {
    onCenterSelection?.(selectedTokens);
    setOpen(false);
  };

  const handleSetVisibility = (visible) => {
    if (!isGM) return;

    selectedTokens.forEach((token) => {
      const tokenId = token._id ?? token.id;
      if (!tokenId) return;

      emitTokenUpdate(campaignId, tokenId, {
        isVisible: visible,
      });
    });

    setOpen(false);
  };

  const handleAddToInitiative = () => {
    if (!isGM || !initiativeActive) return;

    tokensNotInInitiative.forEach((token) => {
      const tokenId = token._id ?? token.id;
      if (!tokenId) return;

      emitInitiativeAdd(campaignId, {
        tokenId,
      });
    });

    setOpen(false);
  };

  const handleRemoveFromInitiative = () => {
    if (!isGM || !initiativeActive) return;

    tokensInInitiative.forEach((token) => {
      const tokenId = token._id ?? token.id;
      if (!tokenId) return;

      emitInitiativeRemove(campaignId, tokenId);
    });

    setOpen(false);
  };

  const handleAddCondition = (condition) => {
    if (!isGM || !condition) return;

    selectedTokens.forEach((token) => {
      const tokenId = token._id ?? token.id;
      if (!tokenId) return;

      emitConditionAdd(campaignId, tokenId, condition);
    });

    setOpen(false);
  };

  const handleRemoveCondition = (condition) => {
    if (!isGM || !condition) return;

    selectedTokens.forEach((token) => {
      const tokenId = token._id ?? token.id;
      if (!tokenId) return;

      emitConditionRemove(campaignId, tokenId, condition);
    });

    setOpen(false);
  };

  const handleDelete = () => {
    if (!isGM) return;

    const ok = window.confirm(
      `¿Eliminar ${selectedCount} token(s) seleccionados? Esta acción no eliminará personajes ni criaturas del compendium.`
    );

    if (!ok) return;

    selectedTokens.forEach((token) => {
      const tokenId = token._id ?? token.id;
      if (!tokenId) return;

      emitTokenDelete(campaignId, tokenId);
    });

    useMapStore.getState().clearTokenSelection?.();
    setOpen(false);
  };

  return (
    <div
      ref={ref}
      className={styles.tokenSelectionBar}
    >
      <div className={styles.tokenSelectionCount}>
        <span className={styles.tokenSelectionDot} />
        <strong>{selectedCount}</strong>
        <span>tokens seleccionados</span>
      </div>

      <div className={styles.tokenSelectionMenuWrap}>
        <button
          type="button"
          className={styles.tokenSelectionMoreBtn}
          onClick={() => setOpen(v => !v)}
          title="Acciones de selección múltiple"
        >
          MAS... <span>{open ? '▴' : '▾'}</span>
        </button>

        {open && (
          <div className={styles.tokenSelectionMenu}>
            <div className={styles.tokenSelectionMenuSection}>
              <div className={styles.tokenSelectionMenuLabel}>
                General
              </div>

              <button
                type="button"
                className={styles.tokenSelectionMenuItem}
                onClick={handleCenter}
              >
                <span>🎯</span>
                Centrar grupo
              </button>

              <button
                type="button"
                className={styles.tokenSelectionMenuItem}
                onClick={handleClear}
              >
                <span>✕</span>
                Limpiar selección
              </button>
            </div>

            {isGM && initiativeActive && (
              <div className={styles.tokenSelectionMenuSection}>
                <div className={styles.tokenSelectionMenuLabel}>
                  Combate
                </div>

                {tokensNotInInitiative.length > 0 && (
                  <button
                    type="button"
                    className={styles.tokenSelectionMenuItem}
                    onClick={handleAddToInitiative}
                  >
                    <span>⚔</span>
                    Agregar a iniciativa
                  </button>
                )}

                {tokensInInitiative.length > 0 && (
                  <button
                    type="button"
                    className={styles.tokenSelectionMenuItem}
                    onClick={handleRemoveFromInitiative}
                  >
                    <span>−</span>
                    Quitar de iniciativa
                  </button>
                )}
              </div>
            )}

            {isGM && (visibleCount > 0 || hiddenCount > 0) && (
              <div className={styles.tokenSelectionMenuSection}>
                <div className={styles.tokenSelectionMenuLabel}>
                  Visibilidad
                </div>

                {visibleCount > 0 && (
                  <button
                    type="button"
                    className={styles.tokenSelectionMenuItem}
                    onClick={() => handleSetVisibility(false)}
                  >
                    <span>🙈</span>
                    Ocultar seleccionados
                  </button>
                )}

                {hiddenCount > 0 && (
                  <button
                    type="button"
                    className={styles.tokenSelectionMenuItem}
                    onClick={() => handleSetVisibility(true)}
                  >
                    <span>👁</span>
                    Mostrar seleccionados
                  </button>
                )}
              </div>
            )}

            {isGM && (
              <div className={styles.tokenSelectionMenuSection}>
                <div className={styles.tokenSelectionMenuLabel}>
                  Estados
                </div>

                <div className={styles.tokenSelectionConditionGrid}>
                  {GROUP_CONDITIONS.map((condition) => (
                    <button
                      key={`add-${condition.id}`}
                      type="button"
                      className={styles.tokenSelectionConditionBtn}
                      onClick={() => handleAddCondition(condition.id)}
                      title={`Aplicar ${condition.label}`}
                    >
                      <span>{condition.icon}</span>
                      <small>+</small>
                    </button>
                  ))}

                  {GROUP_CONDITIONS.map((condition) => (
                    <button
                      key={`remove-${condition.id}`}
                      type="button"
                      className={styles.tokenSelectionConditionBtn}
                      onClick={() => handleRemoveCondition(condition.id)}
                      title={`Quitar ${condition.label}`}
                    >
                      <span>{condition.icon}</span>
                      <small>−</small>
                    </button>
                  ))}
                </div>

                <div className={styles.tokenSelectionConditionHint}>
                  Primera fila aplica, segunda fila quita.
                </div>
              </div>
            )}

            {isGM && (
              <div className={styles.tokenSelectionMenuSection}>
                <div className={styles.tokenSelectionMenuLabel}>
                  Peligro
                </div>

                <button
                  type="button"
                  className={`${styles.tokenSelectionMenuItem} ${styles.tokenSelectionMenuDanger}`}
                  onClick={handleDelete}
                >
                  <span>🗑</span>
                  Eliminar seleccionados
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
