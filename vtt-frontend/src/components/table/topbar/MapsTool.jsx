// ── src/components/table/gm-panel/tools/maps/MapsTool.jsx ─────────
import { useRef, useState } from 'react';
import { MapManagerDropdown } from './MapManagerDropdown';
import styles from '../../GMPanelToolbar.module.css';

export function MapsTool({ isGM, campaignId }) {
  const [mapsOpen, setMapsOpen] = useState(false);
  const mapsRef = useRef(null);

  if (!isGM) return null;

  return (
    <div ref={mapsRef} className={styles.embeddedToolAnchor}>
      <button
        type="button"
        className={`${styles.actionButton} ${mapsOpen ? styles.actionButtonActive : ''}`}
        onClick={() => setMapsOpen((open) => !open)}
        title="Gestión de mapas"
      >
        🗺 Gestión de mapas
      </button>

      <MapManagerDropdown
        campaignId={campaignId}
        isGM={isGM}
        isOpen={mapsOpen}
        onClose={() => setMapsOpen(false)}
        anchorRef={mapsRef}
      />
    </div>
  );
}
