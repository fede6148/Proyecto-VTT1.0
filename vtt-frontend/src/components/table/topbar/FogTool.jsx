// ── src/components/table/topbar/FogTool.jsx ──────────────────
import { useState, useRef, useCallback } from 'react';
import { useUiStore }  from '@/store/ui.store';
import { useMapStore } from '@/store/map.store';
import { emitFogReveal, emitFogReset } from '@/socket/emitters';
import { useClickOutside } from './useClickOutside';
import styles from '../Toolbar.module.css';

export function FogTool({ isGM, campaignId }) {
  const [fogOpen, setFogOpen] = useState(false);
  const fogRef = useRef(null);

  const { activeTool, setActiveTool } = useUiStore();

  useClickOutside(fogRef, useCallback(() => setFogOpen(false), []));

  const handleFogReveal = () => {
    const { activeMap } = useMapStore.getState();
    if (!activeMap) return;
    emitFogReveal(
      campaignId,
      { col: 0, row: 0, width: activeMap.cols, height: activeMap.rows },
      activeMap._id
    );
    setFogOpen(false);
  };

  const handleFogReset = () => {
    const { activeMap } = useMapStore.getState();
    if (!activeMap) return;
    emitFogReset(campaignId, activeMap._id);
    setFogOpen(false);
  };

  if (!isGM) return null;

  return (
    <div className={styles.toolGroup} ref={fogRef} style={{ position: 'relative' }}>
      <button
        className={`${styles.tool} ${fogOpen ? styles.toolActive : ''}`}
        onClick={() => setFogOpen(o => !o)}
        title="Niebla de guerra"
      >
        <span className={styles.toolIcon}>☁</span>
        <span className={styles.toolLabel}>FOG</span>
        <span className={styles.chevron}>{fogOpen ? '▴' : '▾'}</span>
      </button>

      {fogOpen && (
        <div className={`${styles.horizPopup} ${styles.horizPopupFog}`}>
          <button
            className={`${styles.popupBtn} ${activeTool === 'fog:reveal' ? styles.popupBtnActive : ''}`}
            onClick={() => { setActiveTool('fog:reveal'); setFogOpen(false); }}
            title="Click o arrastre para revelar"
          >
            <span>👁</span>
            <span>Revelar niebla</span>
          </button>
          <div className={styles.popupSep} />
          <button
            className={`${styles.popupBtn} ${activeTool === 'fog:hide' ? styles.popupBtnActive : ''}`}
            onClick={() => { setActiveTool('fog:hide'); setFogOpen(false); }}
            title="Click o arrastre para ocultar"
          >
            <span>🌑</span>
            <span>Colocar niebla</span>
          </button>
          <div className={styles.popupSep} />
          <button
            className={styles.popupBtn}
            onClick={handleFogReveal}
            title="Levanta toda la niebla del mapa"
          >
            <span>☀️</span>
            <span>Revelar mapa</span>
          </button>
          <div className={styles.popupSep} />
          <button
            className={styles.popupBtn}
            onClick={handleFogReset}
            title="Ocultar todo el mapa"
          >
            <span>🌑</span>
            <span>Ocultar mapa</span>
          </button>
        </div>
      )}
    </div>
  );
}
