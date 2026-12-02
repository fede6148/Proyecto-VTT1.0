// ── src/components/table/gm-panel/tools/PlayersTool.jsx ───────
import { useMapStore } from '@/store/map.store';
import styles from '../GMPanelToolbar.module.css';

export function PlayersTool({ isGM, maps = [] }) {
  const activeMap = useMapStore(s => s.activeMap);

  if (!isGM) return null;

  return (
    <>
      <div className={styles.currentMapCard}>
        <strong>Mapa activo</strong>
        <span>{activeMap?.name ?? 'Sin mapa activo'}</span>
      </div>

      <div className={styles.panelBody}>
        <section className={styles.section}>
          <h4>Mapas disponibles</h4>

          <button type="button" className={styles.actionButton} disabled>
            🏠 Sala de Espera
          </button>

          {maps.map(map => {
            const mapId = String(map._id ?? map.id);
            const activeId = String(activeMap?._id ?? activeMap?.id ?? '');
            const isActive = mapId === activeId;

            return (
              <button
                key={mapId}
                type="button"
                className={`${styles.actionButton} ${isActive ? styles.actionButtonActive : ''}`}
                disabled
                title="Transferencia pendiente de conectar"
              >
                {isActive ? '📍' : '🗺'} {map.name}
              </button>
            );
          })}

          <p className={styles.muted}>
            La transferencia visual por jugador todavía está pendiente. Para mover la party completa usá Escena → Gestión de mapas → Mover party.
          </p>
        </section>
      </div>
    </>
  );
}
