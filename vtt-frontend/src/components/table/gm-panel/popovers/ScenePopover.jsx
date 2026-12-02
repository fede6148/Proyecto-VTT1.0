// ── src/components/table/gm-panel/popovers/ScenePopover.jsx ────
import { useUiStore } from '@/store/ui.store';
import { useMapStore } from '@/store/map.store';

import { MapsTool } from '../tools/maps/MapsTool';

import styles from '../GMPanelToolbar.module.css';

export function ScenePopover({
  isGM,
  campaignId,
  isEditingMap,
  onToggleEditMap,
  onClose,
}) {
  const activeMap = useMapStore(s => s.activeMap);
  const activeTool = useUiStore(s => s.activeTool);
  const setActiveTool = useUiStore(s => s.setActiveTool);

  if (!isGM) return null;

  const selectTool = (tool) => {
    setActiveTool(tool);
    onClose?.();
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <h3>🗺 Escena</h3>
        <p>Mapa activo, grilla y ajustes de escena.</p>
      </div>

      <div className={styles.currentMapCard}>
        <strong>{activeMap?.name ?? 'Sin mapa activo'}</strong>
        <span>
          {activeMap
            ? `${activeMap.cols ?? '?'} × ${activeMap.rows ?? '?'} celdas`
            : 'Activá o creá un mapa para usar la escena.'}
        </span>
      </div>

      <div className={styles.panelBody}>
        <section className={styles.section}>
          <h4>Gestión de mapas</h4>
          <MapsTool isGM={isGM} campaignId={campaignId} />
        </section>

        <div className={styles.panelDivider} />

        <section className={styles.section}>
          <h4>Herramientas de mapa</h4>

          <button
            type="button"
            className={`${styles.actionButton} ${isEditingMap ? styles.actionButtonActive : ''}`}
            onClick={onToggleEditMap}
          >
            {isEditingMap ? '✅ Edición de mapa activa' : '✏️ Activar edición de mapa'}
          </button>

          <div className={styles.toolGrid}>
            <button
              type="button"
              className={`${styles.actionButton} ${activeTool === 'grid' ? styles.actionButtonActive : ''}`}
              onClick={() => selectTool('grid')}
            >
              # Calibrar grilla
            </button>

            <button
              type="button"
              className={`${styles.actionButton} ${activeTool === 'moveImage' ? styles.actionButtonActive : ''}`}
              onClick={() => selectTool('moveImage')}
            >
              🖼 Mover imagen
            </button>

            <button
              type="button"
              className={`${styles.actionButton} ${activeTool === 'ping' ? styles.actionButtonActive : ''}`}
              onClick={() => selectTool('ping')}
            >
              📍 Ping
            </button>

            <button
              type="button"
              className={`${styles.actionButton} ${activeTool === 'select' ? styles.actionButtonActive : ''}`}
              onClick={() => selectTool('select')}
            >
              ↖ Seleccionar
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
