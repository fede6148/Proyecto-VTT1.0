import { useState, useEffect, useRef } from 'react';
// ── src/components/table/gm-panel/tools/maps/MapManagerDropdown.jsx ───

import { useMapStore } from '@/store/map.store';

import { MapListView }   from './MapListView';
import { CreateMapView } from './CreateMapView';

import styles from '@/components/table/MapManagerPanel.module.css';

export function MapManagerDropdown({
  campaignId,
  isGM,
  isOpen,
  onClose,
  anchorRef,
}) {
  const [view, setView] = useState('list'); // list | create
  const dropRef = useRef(null);
  const activeMap = useMapStore(s => s.activeMap);

  useEffect(() => {
    if (!isOpen) return;

    const handler = (e) => {
      if (
        dropRef.current &&
        !dropRef.current.contains(e.target) &&
        anchorRef?.current &&
        !anchorRef.current.contains(e.target)
      ) {
        onClose();
      }
    };

    document.addEventListener('mousedown', handler);

    return () => document.removeEventListener('mousedown', handler);
  }, [isOpen, onClose, anchorRef]);

  useEffect(() => {
    if (!isOpen) setView('list');
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className={styles.dropdown} ref={dropRef} role="menu">
      <div className={styles.dropHeader}>
        <span className={styles.dropTitle}>🗺 Gestión de mapas</span>
        <button className={styles.dropClose} onClick={onClose}>✕</button>
      </div>

      <div
        style={{
          margin: '8px 10px 10px',
          padding: '10px 12px',
          borderRadius: 12,
          border: '1px solid rgba(200,150,60,.45)',
          background: 'linear-gradient(135deg, rgba(200,150,60,.18), rgba(80,60,120,.18))',
          boxShadow: '0 0 0 1px rgba(255,255,255,.04) inset',
        }}
      >
        <span
          style={{
            display: 'block',
            fontSize: 10,
            letterSpacing: '.08em',
            textTransform: 'uppercase',
            color: 'var(--gold-bright, #f0c040)',
            marginBottom: 3,
          }}
        >
          Mapa actual
        </span>

        <strong
          style={{
            display: 'block',
            fontSize: 14,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {activeMap?.name ?? 'Sin mapa activo'}
        </strong>

        <small style={{ opacity: 0.72 }}>
          {activeMap
            ? `${activeMap.cols ?? '?'} × ${activeMap.rows ?? '?'} celdas`
            : 'Activá o creá un mapa para usar la escena.'}
        </small>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr',
          gap: 6,
          padding: '0 10px 10px',
        }}
      >
        <button
          type="button"
          className={styles.saveBtn}
          onClick={() => setView(view === 'create' ? 'list' : 'create')}
        >
          {view === 'create' ? '← Ver mapas cargados' : '＋ Crear nuevo mapa'}
        </button>
      </div>

      {view === 'list' && (
        <MapListView
          campaignId={campaignId}
          isGM={isGM}
          embedded
          onClose={onClose}
        />
      )}

      {view === 'create' && (
        <CreateMapView
          campaignId={campaignId}
          onBack={() => setView('list')}
          onClose={onClose}
        />
      )}
    </div>
  );
}
