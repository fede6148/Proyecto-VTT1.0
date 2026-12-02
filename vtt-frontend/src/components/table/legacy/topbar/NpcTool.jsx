// ── src/components/table/legacy/topbar/NpcTool.jsx ──────────────────
import { useMemo, useState, useRef, useCallback } from 'react';
import { useMapStore } from '@/store/map.store';
import { emitTokenCreate } from '@/socket/emitters';

import { useClickOutside } from './useClickOutside';
import styles from '../Toolbar.module.css';

const inputStyle = {
  width: '100%',
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'rgba(0,0,0,0.25)',
  color: 'inherit',
  padding: '7px 8px',
  fontSize: 11,
  outline: 'none',
  boxSizing: 'border-box',
};

export function NpcTool({ isGM, campaignId }) {
  const [npcOpen, setNpcOpen] = useState(false);
  const [npcVisible, setNpcVisible] = useState(true);
  const [npcName, setNpcName] = useState('NPC');
  const [encounterName, setEncounterName] = useState('');

  const npcRef = useRef(null);

  const activeMap = useMapStore(s => s.activeMap);
  const tokens = useMapStore(s => s.tokens);

  useClickOutside(npcRef, useCallback(() => setNpcOpen(false), []));

  const encounters = useMemo(() => {
    const names = new Set();

    Object.values(tokens ?? {}).forEach((token) => {
      if (token.isPlayerToken) return;

      const group = String(token.visibilityGroup ?? '').trim();
      if (group) names.add(group);
    });

    return [...names].sort((a, b) => a.localeCompare(b));
  }, [tokens]);

  if (!isGM) return null;

  const handleCreateNpc = () => {
    if (!activeMap?._id) {
      window.alert('No hay mapa activo para crear el NPC.');
      return;
    }

    const cleanName = npcName.trim();
    const cleanEncounter = encounterName.trim();

    if (!cleanName) {
      window.alert('El NPC necesita un nombre.');
      return;
    }

    emitTokenCreate(campaignId, {
      mapId: activeMap._id,
      name: cleanName,
      col: 1,
      row: 1,
      sizeInCells: 1,
      visionRadius: 0,
      isPlayerToken: false,
      isVisible: npcVisible,
      visibilityGroup: cleanEncounter || null,
      hp: {
        current: 10,
        max: 10,
      },
      conditions: [],
      stats: {},
    });

    setNpcName('NPC');
    setEncounterName('');
    setNpcOpen(false);
  };

  return (
    <div className={styles.toolGroup} ref={npcRef}>
      <div style={{ position: 'relative' }}>
        <button
          className={`${styles.tool} ${npcOpen ? styles.toolActive : ''}`}
          onClick={() => setNpcOpen((open) => !open)}
          title="NPCs"
        >
          <span className={styles.toolIcon}>👤</span>
          <span className={styles.toolLabel}>NPC</span>
          <span className={styles.chevron}>{npcOpen ? '▴' : '▾'}</span>
        </button>

        {npcOpen && (
          <div className={styles.dropdown}>
            <div className={styles.dropHeader}>Crear NPC</div>

            <div style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input
                value={npcName}
                onChange={(e) => setNpcName(e.target.value)}
                placeholder="Nombre del NPC"
                style={inputStyle}
              />

              <input
                value={encounterName}
                onChange={(e) => setEncounterName(e.target.value)}
                placeholder="Encuentro, ej: Campamento Goblin"
                list="npc-encounters"
                style={inputStyle}
              />

              <datalist id="npc-encounters">
                {encounters.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>

              <button
                type="button"
                className={styles.dropItem}
                onClick={() => setNpcVisible((visible) => !visible)}
              >
                {npcVisible ? '👁 Visible para jugadores' : '🚫 Oculto para jugadores'}
              </button>

              <button
                type="button"
                className={styles.dropItem}
                onClick={handleCreateNpc}
              >
                ➕ Crear NPC
              </button>
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        className={`${styles.tool} ${styles.toggleTool} ${
          npcVisible ? styles.toggleOn : styles.toggleOff
        }`}
        onClick={() => setNpcVisible((visible) => !visible)}
        title={npcVisible ? 'NPCs visibles' : 'NPCs ocultos'}
      >
        <span className={styles.toolIcon}>{npcVisible ? '👁' : '🚫'}</span>
        <span className={styles.toolLabel}>NPC</span>
      </button>
    </div>
  );
}