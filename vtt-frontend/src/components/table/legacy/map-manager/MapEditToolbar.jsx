// ── src/components/table/map-manager/MapEditToolbar.jsx ───────
import { useState, useRef } from 'react';
import { useUiStore }        from '@/store/ui.store';
import { Assets2DPopover }   from '../Assets2DPopover';
import { GridPopover }       from './GridPopover';
import { WallToolPopover }   from './WallToolPopover';
import { LightToolPopover }  from './LightToolPopover';
import { RegionToolPopover } from './RegionToolPopover';
import { usePopoverStyle }   from './usePopoverStyle';
import styles                from '../MapManagerPanel.module.css';

const TOOLS = [
  { id: 'fog:reveal', icon: '🔦', label: 'Revelar niebla', canvas: true  },
  { id: 'fog:hide',   icon: '🌑', label: 'Ocultar niebla', canvas: true  },
  { id: 'spawn',      icon: '🟢', label: 'Spawn jugadores', canvas: false },
  { id: 'npcspawn',   icon: '🔴', label: 'Spawn NPCs',      canvas: false },
];

export function MapEditToolbar({ campaignId, onClose }) {
  const {
    activeTool, setActiveTool,
    clearGridCalibration, clearPreviewGrid,
  } = useUiStore();
  const { getStyle } = usePopoverStyle();

  // ── Popovers ─────────────────────────────────────────────────
  const [gridPopover,   setGridPopover]   = useState(false);
  const [wallPopover,   setWallPopover]   = useState(false);
  const [lightPopover,  setLightPopover]  = useState(false);
  const [regionPopover, setRegionPopover] = useState(false);
  const [assetsPopover, setAssetsPopover] = useState(false);

  // ── Estilos de posición ──────────────────────────────────────
  const [wallStyle,   setWallStyle]   = useState({});
  const [lightStyle,  setLightStyle]  = useState({});
  const [regionStyle, setRegionStyle] = useState({});
  const [assetsStyle, setAssetsStyle] = useState({});

  // ── Refs de botones ──────────────────────────────────────────
  const wallBtnRef   = useRef(null);
  const lightBtnRef  = useRef(null);
  const regionBtnRef = useRef(null);
  const assetsBtnRef = useRef(null);

  // ── Cierre mutuo ─────────────────────────────────────────────
  const closeAll = (keep = null) => {
    if (keep !== 'wall')   setWallPopover(false);
    if (keep !== 'light')  setLightPopover(false);
    if (keep !== 'region') setRegionPopover(false);
    if (keep !== 'assets') setAssetsPopover(false);
    setGridPopover(false);
    clearGridCalibration();
    clearPreviewGrid();
  };

  // ── Grilla ───────────────────────────────────────────────────
  const handleGridTool = () => {
    if (gridPopover) {
      setActiveTool('select');
      clearGridCalibration();
      clearPreviewGrid();
      setGridPopover(false);
    } else {
      closeAll();
      setActiveTool('grid');
      setGridPopover(true);
    }
  };

  // ── Cierre general ───────────────────────────────────────────
  const handleClose = () => {
    setActiveTool('select');
    clearGridCalibration();
    clearPreviewGrid();
    setGridPopover(false);
    setWallPopover(false);
    setLightPopover(false);
    setRegionPopover(false);
    setAssetsPopover(false);
    onClose();
  };

  return (
    <div className={styles.sidebarToolbar}>
      <button className={styles.sidebarClose} onClick={handleClose} title="Cerrar">✕</button>

      {/* ── Grilla ── */}
      <div style={{ position: 'relative' }}>
        <button
          className={`${styles.sidebarTool} ${gridPopover ? styles.sidebarToolActive : ''}`}
          onClick={handleGridTool}
          title="Ajustar grilla"
        >
          <span className={styles.sidebarToolIcon}>⊞</span>
        </button>

        {gridPopover && (
          <GridPopover
            campaignId={campaignId}
            onClose={() => {
              setGridPopover(false);
              setActiveTool('select');
              clearGridCalibration();
              clearPreviewGrid();
            }}
          />
        )}
      </div>

      {/* ── Paredes ── */}
      <div style={{ position: 'relative' }}>
        <button
          ref={wallBtnRef}
          className={`${styles.sidebarTool} ${wallPopover ? styles.sidebarToolActive : ''}`}
          onClick={() => {
            const next = !wallPopover;
            if (next) { closeAll('wall'); setWallStyle(getStyle(wallBtnRef)); setWallPopover(true); }
            else      { setWallPopover(false); setActiveTool('select'); }
          }}
          title="Paredes y Aperturas"
        >
          <span className={styles.sidebarToolIcon}>🧱</span>
        </button>

        {wallPopover && (
          <WallToolPopover
            campaignId={campaignId}
            style={wallStyle}
            onClose={() => { setWallPopover(false); setActiveTool('select'); }}
          />
        )}
      </div>

      {/* ── Luces ── */}
      <div style={{ position: 'relative' }}>
        <button
          ref={lightBtnRef}
          className={`${styles.sidebarTool} ${lightPopover ? styles.sidebarToolActive : ''} ${styles.sidebarToolLight}`}
          onClick={() => {
            const next = !lightPopover;
            if (next) { closeAll('light'); setLightStyle(getStyle(lightBtnRef)); setLightPopover(true); }
            else      { setLightPopover(false); setActiveTool('select'); }
          }}
          title="Luces"
        >
          <span className={styles.sidebarToolIcon}>💡</span>
        </button>

        {lightPopover && (
          <LightToolPopover
            campaignId={campaignId}
            style={lightStyle}
            onClose={() => { setLightPopover(false); setActiveTool('select'); }}
          />
        )}
      </div>

      {/* ── Regiones ── */}
      <div style={{ position: 'relative' }}>
        <button
          ref={regionBtnRef}
          className={`${styles.sidebarTool} ${regionPopover ? styles.sidebarToolActive : ''} ${styles.sidebarToolRegion}`}
          onClick={() => {
            const next = !regionPopover;
            if (next) { closeAll('region'); setRegionStyle(getStyle(regionBtnRef)); setRegionPopover(true); }
            else      { setRegionPopover(false); setActiveTool('select'); }
          }}
          title="Regiones y Triggers"
        >
          <span className={styles.sidebarToolIcon}>🗺</span>
        </button>

        {regionPopover && (
          <RegionToolPopover
            campaignId={campaignId}
            style={regionStyle}
            onClose={() => { setRegionPopover(false); setActiveTool('select'); }}
          />
        )}
      </div>

      {/* ── Herramientas canvas simples ── */}
      {TOOLS.map(t => (
        <button
          key={t.id}
          className={`${styles.sidebarTool} ${activeTool === t.id ? styles.sidebarToolActive : ''}`}
          onClick={() => t.canvas && setActiveTool(activeTool === t.id ? 'select' : t.id)}
          title={t.label}
        >
          <span className={styles.sidebarToolIcon}>{t.icon}</span>
        </button>
      ))}

      {/* ── Assets 2D ── */}
      <div style={{ position: 'relative' }}>
        <button
          ref={assetsBtnRef}
          className={`${styles.sidebarTool} ${assetsPopover ? styles.sidebarToolActive : ''}`}
          onClick={() => {
            const next = !assetsPopover;
            if (next) { closeAll('assets'); setAssetsStyle(getStyle(assetsBtnRef, 320)); setAssetsPopover(true); }
            else      { setAssetsPopover(false); }
          }}
          title="Assets 2D"
        >
          <span className={styles.sidebarToolIcon}>📦</span>
        </button>

        {assetsPopover && (
          <Assets2DPopover
            campaignId={campaignId}
            style={assetsStyle}
            onClose={() => setAssetsPopover(false)}
          />
        )}
      </div>
    </div>
  );
}
