// ── src/components/table/gm-panel/popovers/CompendiumPopover.jsx ─
import { CompendiumTool } from '../tools/CompendiumTool';
import styles from '../GMPanelToolbar.module.css';

export function CompendiumPopover({ campaignId, isGM, onClose }) {
  if (!isGM) return null;

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>📚 Compendium</h3>
        <p>Plantillas de criaturas para crear NPCs y encuentros.</p>
      </div>

      <CompendiumTool
        campaignId={campaignId}
        isGM={isGM}
        onClose={onClose}
      />
    </div>
  );
}
