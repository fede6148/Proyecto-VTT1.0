// ── src/components/table/gm-panel/tools/RulerTool.jsx ─────────
import { useUiStore } from '@/store/ui.store';
import styles from '../GMPanelToolbar.module.css';

const RULER_TYPES = [
  { id: 'line',   icon: '━', label: 'Recta' },
  { id: 'circle', icon: '◯', label: 'Círculo' },
  { id: 'square', icon: '▢', label: 'Cuadrado' },
  { id: 'cone',   icon: '◁', label: 'Cono' },
];

export function RulerTool({ onClose }) {
  const activeTool = useUiStore(s => s.activeTool);
  const setActiveTool = useUiStore(s => s.setActiveTool);
  const coneAngle = useUiStore(s => s.coneAngle);

  const setConeAngle = (deg) => {
    useUiStore.getState().setConeAngle?.(parseInt(deg, 10));
  };

  const selectRuler = (id) => {
    setActiveTool(`measure:${id}`);
    onClose?.();
  };

  const disableRuler = () => {
    setActiveTool('select');
    onClose?.();
  };

  return (
    <div className={styles.panelBody}>
      <section className={styles.section}>
        <h4>Tipo de medición</h4>

        <div className={styles.toolGrid}>
          {RULER_TYPES.map(type => (
            <button
              key={type.id}
              type="button"
              className={`${styles.actionButton} ${activeTool === `measure:${type.id}` ? styles.actionButtonActive : ''}`}
              onClick={() => selectRuler(type.id)}
            >
              <span>{type.icon}</span>
              <span>{type.label}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <h4>Cono</h4>
        <div className={styles.field}>
          <label>Apertura</label>
          <input
            type="number"
            min="10"
            max="360"
            step="5"
            value={coneAngle ?? 60}
            onChange={e => setConeAngle(e.target.value)}
          />
        </div>
      </section>

      <div className={styles.panelDivider} />

      <button
        type="button"
        className={`${styles.actionButton} ${styles.actionButtonDanger}`}
        onClick={disableRuler}
      >
        ✕ Desactivar regla
      </button>
    </div>
  );
}
