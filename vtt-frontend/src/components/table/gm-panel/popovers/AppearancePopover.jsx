// ── src/components/table/gm-panel/popovers/AppearancePopover.jsx
import { AppearanceTool } from '@/components/table/gm-panel/tools/AppearanceTool';
import styles from '../GMPanelToolbar.module.css';

export function AppearancePopover({ isGM }) {
  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>🎨 Apariencia</h3>
        <p>Tema visual y ambiente de escena.</p>
      </div>

      <AppearanceTool isGM={isGM} />
    </div>
  );
}
