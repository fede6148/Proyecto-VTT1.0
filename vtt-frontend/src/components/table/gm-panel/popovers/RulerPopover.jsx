// ── src/components/table/gm-panel/popovers/RulerPopover.jsx ────
import { RulerTool } from '@/components/table/gm-panel/tools/RulerTool';
import styles from '../GMPanelToolbar.module.css';

export function RulerPopover({ onClose }) {
  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>📏 Regla</h3>
        <p>Medición de distancias y áreas.</p>
      </div>

      <RulerTool onClose={onClose} />
    </div>
  );
}
