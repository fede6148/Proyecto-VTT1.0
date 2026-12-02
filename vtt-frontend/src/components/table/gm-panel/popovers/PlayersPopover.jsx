// ── src/components/table/gm-panel/popovers/PlayersPopover.jsx ──
import { useMapStore } from '@/store/map.store';

import { PartyTransferView } from '../tools/maps/PartyTransferView';

import styles from '../GMPanelToolbar.module.css';

export function PlayersPopover({
  isGM,
  campaignId,
  onClose,
}) {
  const activeMap = useMapStore(s => s.activeMap);

  if (!isGM) return null;

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>🧑‍🤝‍🧑 Jugadores</h3>
        <p>Transferencia visual de jugadores y party.</p>
      </div>

      <div className={styles.panelBody}>
        <section className={styles.section}>
          <h4>Mapa activo</h4>
          <p style={{ margin: 0, opacity: 0.8 }}>
            {activeMap?.name ?? 'Sin mapa activo'}
          </p>
        </section>

        <section className={styles.section}>
          <h4>Mover jugadores</h4>

          <PartyTransferView
            campaignId={campaignId}
            onBack={onClose}
            onClose={onClose}
          />
        </section>
      </div>
    </div>
  );
}
