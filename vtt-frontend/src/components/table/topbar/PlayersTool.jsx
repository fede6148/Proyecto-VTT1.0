// ── src/components/table/topbar/PlayersTool.jsx ──────────────
import { useState, useRef, useCallback } from 'react';
import { useClickOutside } from './useClickOutside';
import styles from '../Toolbar.module.css';

export function PlayersTool({ isGM, maps = [], activeMap }) {
  const [playersOpen, setPlayersOpen] = useState(false);
  const playersRef = useRef(null);

  useClickOutside(playersRef, useCallback(() => setPlayersOpen(false), []));

  const activeMapName = activeMap?.name ?? '...';

  if (!isGM) return null;

  return (
    <div ref={playersRef} style={{ position: 'relative' }}>
      <button
        className={`${styles.tool} ${playersOpen ? styles.toolActive : ''}`}
        onClick={() => setPlayersOpen(o => !o)}
        title="Enviar jugadores a un mapa"
      >
        <span className={styles.toolIcon}>🧑‍🤝‍🧑</span>
        <span
          className={styles.toolLabel}
          style={{ maxWidth: 100, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
        >
          Players en: {activeMapName}
        </span>
        <span className={styles.chevron}>{playersOpen ? '▴' : '▾'}</span>
      </button>

      {playersOpen && (
        <div className={styles.dropdown} style={{ minWidth: 200 }}>
          <div className={styles.dropHeader}>Enviar jugadores a...</div>

          <button
            className={styles.dropItem}
            onClick={() => { /* TODO: emitir cambio de mapa */ setPlayersOpen(false); }}
          >
            🏠 Sala de Espera
          </button>

          {maps.map(m => (
            <button
              key={m._id}
              className={`${styles.dropItem} ${m._id === activeMap?._id ? styles.dropItemActive : ''}`}
              onClick={() => { /* TODO: emitir cambio de mapa a m._id */ setPlayersOpen(false); }}
            >
              {m._id === activeMap?._id ? '📍' : '🗺'} {m.name}
              {m._id === activeMap?._id && <span className={styles.dropBadge}>Actual</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
