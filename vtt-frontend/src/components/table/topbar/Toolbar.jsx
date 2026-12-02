// ── src/components/table/topbar/Toolbar.jsx ──────────────────
import { useUiStore } from '@/store/ui.store';
import { useMapStore } from '@/store/map.store';
import { RulerTool } from './RulerTool';
import { AppearanceTool } from './AppearanceTool';
import { InitiativeTool } from './InitiativeTool';
import styles from '../Toolbar.module.css';

export function Toolbar({
  isGM,
  campaignId,
  initiativeOpen,
  onToggleInitiative,
  onToggleGmPanel,
}) {
  const { activeTool, setActiveTool } = useUiStore();
  const activeMap = useMapStore(s => s.activeMap);

  return (
    <div className={styles.toolbar}>
      <div
        className={styles.toolGroup}
        title="Mapa activo"
        style={{
          minWidth: 160,
          maxWidth: 240,
          padding: '0 10px',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          opacity: 0.9,
        }}
      >
        <span>🗺</span>
        <span
          className={styles.toolLabel}
          style={{
            maxWidth: 180,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {activeMap?.name ?? 'Sin mapa activo'}
        </span>
      </div>

      <div className={styles.separator} />

      <div className={styles.toolGroup}>
        <button
          className={`${styles.tool} ${activeTool === 'select' ? styles.toolActive : ''}`}
          onClick={() => setActiveTool('select')}
          title="Seleccionar / mover"
        >
          <span className={styles.toolIcon}>↖</span>
        </button>
      </div>

      <div className={styles.separator} />

      <RulerTool />

      <div className={styles.separator} />

      <InitiativeTool
        campaignId={campaignId}
        isGM={isGM}
      />

      {isGM && onToggleGmPanel && (
        <>
          <div className={styles.separator} />

          <div className={styles.toolGroup}>
            <button
              className={styles.tool}
              onClick={onToggleGmPanel}
              title="Panel GM"
            >
              <span className={styles.toolIcon}>☰</span>
            </button>
          </div>
        </>
      )}

      <div className={styles.separator} />

      <AppearanceTool isGM={isGM} />
    </div>
  );
}