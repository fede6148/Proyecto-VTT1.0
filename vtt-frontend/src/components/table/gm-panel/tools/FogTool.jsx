// ── src/components/table/gm-panel/tools/FogTool.jsx ───────────
import { useUiStore } from '@/store/ui.store';
import { useMapStore } from '@/store/map.store';
import { emitFogReveal, emitFogReset } from '@/socket/emitters';
import styles from '../GMPanelToolbar.module.css';

export function FogTool({ isGM, campaignId, onClose }) {
  const { activeTool, setActiveTool } = useUiStore();

  if (!isGM) return null;

  const setTool = (tool) => {
    setActiveTool(tool);
    onClose?.();
  };

  const revealAll = () => {
    const { activeMap } = useMapStore.getState();
    if (!activeMap?._id) return;

    emitFogReveal(
      campaignId,
      { col: 0, row: 0, width: activeMap.cols, height: activeMap.rows },
      activeMap._id
    );

    onClose?.();
  };

  const resetFog = () => {
    const { activeMap } = useMapStore.getState();
    if (!activeMap?._id) return;

    emitFogReset(campaignId, activeMap._id);
    onClose?.();
  };

  return (
    <div className={styles.panelBody}>
      <section className={styles.section}>
        <h4>Pincel</h4>

        <div className={styles.toolGrid}>
          <button
            type="button"
            className={`${styles.actionButton} ${activeTool === 'fog:reveal' ? styles.actionButtonActive : ''}`}
            onClick={() => setTool('fog:reveal')}
          >
            👁 Revelar
          </button>

          <button
            type="button"
            className={`${styles.actionButton} ${activeTool === 'fog:hide' ? styles.actionButtonActive : ''}`}
            onClick={() => setTool('fog:hide')}
          >
            🌑 Ocultar
          </button>
        </div>
      </section>

      <div className={styles.panelDivider} />

      <section className={styles.section}>
        <h4>Mapa completo</h4>

        <div className={styles.toolGrid}>
          <button type="button" className={styles.actionButton} onClick={revealAll}>
            ☀️ Revelar mapa
          </button>

          <button type="button" className={styles.actionButton} onClick={resetFog}>
            🌑 Ocultar mapa
          </button>
        </div>

        <p className={styles.muted}>
          El pincel funciona con click o arrastre sobre el canvas.
        </p>
      </section>
    </div>
  );
}
