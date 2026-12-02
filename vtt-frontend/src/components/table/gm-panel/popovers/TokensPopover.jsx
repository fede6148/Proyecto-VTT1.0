// ── src/components/table/gm-panel/popovers/TokensPopover.jsx ──
import { TokensTool } from '@/components/table/gm-panel/tools/TokensTool';
import styles from '../GMPanelToolbar.module.css';

export function TokensPopover({ isGM, campaignId }) {
  if (!isGM) return null;

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>👥 Tokens</h3>
        <p>NPCs, encuentros y party.</p>
      </div>

      <TokensTool isGM={isGM} campaignId={campaignId} />
    </div>
  );
}
