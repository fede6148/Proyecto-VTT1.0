// ── src/components/table/topbar/RulerTool.jsx ────────────────
import { useState, useRef, useCallback } from 'react';
import { useUiStore } from '@/store/ui.store';
import { useClickOutside } from './useClickOutside';
import styles from '../Toolbar.module.css';

const RULER_TYPES = [
  { id: 'line',   icon: '━', label: 'Recta'    },
  { id: 'circle', icon: '◯', label: 'Círculo'  },
  { id: 'square', icon: '▢', label: 'Cuadrado' },
  { id: 'cone',   icon: '◁', label: 'Cono'     },
];

export function RulerTool() {
  const [rulerOpen,     setRulerOpen]     = useState(false);
  const [rulerTypeOpen, setRulerTypeOpen] = useState(false);
  const [rulerActive,   setRulerActive]   = useState(false);
  const [rulerForAll,   setRulerForAll]   = useState(false);
  const [rulerType,     setRulerType]     = useState('line');
  const rulerRef = useRef(null);

  const { setActiveTool } = useUiStore();
  const coneAngle    = useUiStore(s => s.coneAngle);
  const setConeAngle = (deg) => useUiStore.getState().setConeAngle(parseInt(deg));

  useClickOutside(rulerRef, useCallback(() => {
    setRulerOpen(false);
    setRulerTypeOpen(false);
  }, []));

  const handleRulerTypeSelect = (id) => {
    setRulerType(id);
    setRulerActive(true);
    setActiveTool(`measure:${id}`);
    setRulerTypeOpen(false);
    setRulerOpen(false); // libera el canvas
  };

  const currentType = RULER_TYPES.find(r => r.id === rulerType);

  return (
    <div className={styles.toolGroup} ref={rulerRef} style={{ position: 'relative' }}>
      <button
        className={`${styles.tool} ${rulerOpen || rulerActive ? styles.toolActive : ''}`}
        onClick={() => setRulerOpen(o => !o)}
        title="Regla de medición"
      >
        <span className={styles.toolIcon}>📏</span>
        <span className={styles.toolLabel}>Regla</span>
        <span className={styles.chevron}>{rulerOpen ? '▴' : '▾'}</span>
      </button>

      {rulerOpen && (
        <div className={`${styles.horizPopup} ${styles.horizPopupRuler}`}>

          {/* Vista GM / Todos */}
          <button
            className={`${styles.popupBtn} ${rulerForAll ? styles.popupBtnActive : ''}`}
            onClick={() => setRulerForAll(v => !v)}
            title="Mostrar regla a todos los jugadores"
          >
            <span>{rulerForAll ? '👥' : '🔒'}</span>
            <span>Vista: {rulerForAll ? 'Todos' : 'Solo GM'}</span>
          </button>

          <div className={styles.popupSep} />

          {/* Selector de tipo */}
          <div style={{ position: 'relative' }}>
            <button
              className={`${styles.popupBtn} ${rulerActive ? styles.popupBtnActive : ''}`}
              onClick={() => setRulerTypeOpen(o => !o)}
            >
              <span>{currentType?.icon ?? '━'}</span>
              <span>Regla activa: {currentType?.label}</span>
              <span className={styles.chevron}>▾</span>
            </button>

            {rulerTypeOpen && (
              <div className={`${styles.horizPopup} ${styles.horizPopupType}`}>
                {RULER_TYPES.map(rt => (
                  <button
                    key={rt.id}
                    className={`${styles.popupBtn} ${rulerType === rt.id ? styles.popupBtnActive : ''}`}
                    onClick={() => handleRulerTypeSelect(rt.id)}
                  >
                    <span>{rt.icon}</span>
                    <span>{rt.label}</span>
                  </button>
                ))}
                {rulerType === 'cone' && (
                  <>
                    <div className={styles.popupSep} />
                    <div className={styles.popupRow}>
                      <span className={styles.popupLabel}>Apertura</span>
                      <input
                        type="number" min="10" max="360" step="5"
                        value={coneAngle}
                        onChange={e => setConeAngle(parseInt(e.target.value))}
                        className={styles.popupSpinner}
                      />
                      <span className={styles.popupLabel}>°</span>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className={styles.popupSep} />

          {/* Desactivar regla */}
          {rulerActive && (
            <button
              className={`${styles.popupBtn} ${styles.popupBtnDanger}`}
              onClick={() => { setRulerActive(false); setActiveTool('select'); setRulerOpen(false); }}
            >
              <span>✕</span>
              <span>Desactivar</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
