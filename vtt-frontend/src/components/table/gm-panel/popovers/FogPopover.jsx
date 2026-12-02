// ── src/components/table/gm-panel/popovers/FogPopover.jsx ──────
import { FogTool } from '@/components/table/gm-panel/tools/FogTool';
import styles from '../GMPanelToolbar.module.css';

export function FogPopover({ isGM, campaignId, onClose }) {
  if (!isGM) return null;

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>🌫 Fog of War</h3>
        <p>Herramientas de niebla para el mapa activo.</p>
      </div>

      <FogTool isGM={isGM} campaignId={campaignId} onClose={onClose} />
    </div>
  );
}
