// ── src/components/table/left-panel/LeftGmPanel.jsx ────────────
import { useMapStore } from '@/store/map.store';

import { NpcTool }     from '../toolbar/NpcTool';
import { FogTool }     from '../toolbar/FogTool';
import { PlayersTool } from '../toolbar/PlayersTool';
import { MapsTool }    from '../toolbar/MapsTool';
import { NpcManager }  from '../gm-panel/tools/NpcManager';

import styles from './LeftGmPanel.module.css';

export function LeftGmPanel({
  isOpen,
  isGM,
  campaignId,
  maps = [],
  isEditingMap = false,
  onToggleEditMap,
  onClose,
}) {
  const { activeMap } = useMapStore();

  if (!isGM || !isOpen) return null;

  return (
    <aside className={styles.panel}>
      <header className={styles.header}>
        <h2 className={styles.title}>Panel GM</h2>

        <button
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          title="Cerrar panel GM"
        >
          ×
        </button>
      </header>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Escena</h3>

        <div className={styles.placeholderList}>
          <button className={styles.placeholderButton} disabled>
            🗺 Mapa activo: {activeMap?.name ?? 'Sin mapa'}
          </button>
        </div>

        <MapsTool
          isGM={isGM}
          campaignId={campaignId}
        />

        <PlayersTool
          isGM={isGM}
          maps={maps}
          activeMap={activeMap}
        />
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Tokens</h3>

        <NpcTool
          isGM={isGM}
          campaignId={campaignId}
        />

        <NpcManager
          campaignId={campaignId}
          isGM={isGM}
        />
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Editor de mapa</h3>

        <button
          type="button"
          className={styles.placeholderButton}
          onClick={onToggleEditMap}
          title={isEditingMap ? 'Cerrar editor de mapa' : 'Abrir editor de mapa'}
        >
          {isEditingMap ? '✕ Cerrar editor' : '✏️ Editar mapa actual'}
        </button>

        <div className={styles.placeholderList}>
          <button className={styles.placeholderButton} disabled>
            Paredes / Aperturas
          </button>

          <button className={styles.placeholderButton} disabled>
            Luces
          </button>

          <button className={styles.placeholderButton} disabled>
            Regiones
          </button>

          <button className={styles.placeholderButton} disabled>
            Assets
          </button>
        </div>
      </section>

      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>Fog</h3>

        <FogTool
          isGM={isGM}
          campaignId={campaignId}
        />
      </section>
    </aside>
  );
}