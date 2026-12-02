// ── src/components/table/gm-panel/tools/NpcManager.jsx ─────────
import { useEffect, useMemo, useState } from 'react';
import { useMapStore } from '@/store/map.store';
import { useEncounterStore } from '@/store/encounter.store';
import { emitMapSync, emitTokenDelete, emitTokenUpdate } from '@/socket/emitters';
import styles from './NpcManager.module.css';

const smallBtn = {
  cursor: 'pointer',
  border: '0',
  borderRadius: 6,
  padding: '4px 6px',
  background: 'rgba(255,255,255,0.08)',
  color: 'inherit',
};

const inputStyle = {
  width: '100%',
  minWidth: 0,
  borderRadius: 8,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'rgba(0,0,0,0.25)',
  color: 'inherit',
  padding: '7px 8px',
  fontSize: 11,
  outline: 'none',
};

const toId = (value) => String(value?._id ?? value?.id ?? value ?? '');

const getTokenEncounterLabel = (token, encounters) => {
  const encounterId = toId(token.encounterId);

  if (encounterId) {
    const encounter = encounters.find(enc => toId(enc) === encounterId);
    if (encounter) return encounter.name;
  }

  const legacyGroup = String(token.visibilityGroup ?? '').trim();
  return legacyGroup || 'Sin encuentro';
};

const getTokenEncounterId = (token, encounters) => {
  const encounterId = toId(token.encounterId);

  if (encounterId && encounters.some(enc => toId(enc) === encounterId)) {
    return encounterId;
  }

  return '';
};

export function NpcManager({ campaignId, isGM }) {
  const activeMap = useMapStore(s => s.activeMap);
  const tokens = useMapStore(s => s.tokens);

  const activeMapId = activeMap?._id ?? activeMap?.id ?? null;

  const encountersById = useEncounterStore(s => s.encounters);
  const loadEncounters = useEncounterStore(s => s.loadEncounters);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all'); // all | visible | hidden
  const [showNpcList, setShowNpcList] = useState(true);
  const [showEncounters, setShowEncounters] = useState(true);

  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [editingTokenId, setEditingTokenId] = useState(null);

  useEffect(() => {
    if (!isGM || !campaignId || !activeMapId) return;
    loadEncounters(campaignId, activeMapId);
  }, [isGM, campaignId, activeMapId, loadEncounters]);

  const encounters = useMemo(() => {
    if (!activeMapId) return [];

    return Object.values(encountersById ?? {})
      .filter(encounter =>
        String(encounter.mapId ?? '') === String(activeMapId)
      )
      .sort((a, b) =>
        String(a.name ?? '').localeCompare(String(b.name ?? ''))
      );
  }, [encountersById, activeMapId]);

  const allNpcs = useMemo(() => {
    return Object.values(tokens ?? {})
      .filter(token => {
        if (!token) return false;
        if (token.isPlayerToken) return false;

        const tokenMapId = token.mapId ? String(token.mapId) : null;
        if (activeMapId && tokenMapId && tokenMapId !== String(activeMapId)) {
          return false;
        }

        return true;
      })
      .sort((a, b) => {
        const groupCompare = getTokenEncounterLabel(a, encounters)
          .localeCompare(getTokenEncounterLabel(b, encounters));

        if (groupCompare !== 0) return groupCompare;

        return String(a.name ?? '').localeCompare(String(b.name ?? ''));
      });
  }, [tokens, encounters, activeMapId]);

  const tokenCountByEncounter = useMemo(() => {
    const counts = {};

    encounters.forEach(encounter => {
      counts[toId(encounter)] = 0;
    });

    allNpcs.forEach(token => {
      const encounterId = toId(token.encounterId);

      if (encounterId && counts[encounterId] !== undefined) {
        counts[encounterId]++;
      }
    });

    return counts;
  }, [allNpcs, encounters]);

  const legacyGroupCount = useMemo(() => {
    return allNpcs.filter(token => {
      if (toId(token.encounterId)) return false;
      return Boolean(String(token.visibilityGroup ?? '').trim());
    }).length;
  }, [allNpcs]);

  const stats = useMemo(() => {
    const total = allNpcs.length;
    const hidden = allNpcs.filter(t => t.isVisible === false).length;
    const visible = total - hidden;

    return { total, visible, hidden };
  }, [allNpcs]);

  const npcs = useMemo(() => {
    const q = query.trim().toLowerCase();

    return allNpcs.filter((token) => {
      const isVisible = token.isVisible ?? true;

      if (filter === 'visible' && !isVisible) return false;
      if (filter === 'hidden' && isVisible) return false;

      if (!q) return true;

      const haystack = [
        token.name,
        getTokenEncounterLabel(token, encounters),
      ].join(' ').toLowerCase();

      return haystack.includes(q);
    });
  }, [allNpcs, encounters, query, filter]);

  if (!isGM) return null;

  const handleToggleVisible = (token) => {
    emitTokenUpdate(campaignId, token._id, {
      isVisible: !(token.isVisible ?? true),
    });
  };

  const handleDelete = (token) => {
    emitTokenDelete(campaignId, token._id);
    setConfirmDeleteId(null);
  };

  const handleAssignEncounter = (token, encounterId) => {
    const selectedEncounter = encounters.find(
      encounter => toId(encounter) === String(encounterId)
    );

    emitTokenUpdate(campaignId, token._id, {
      encounterId: selectedEncounter?._id ?? null,
      visibilityGroup: selectedEncounter?.name ?? null,
      isVisible: selectedEncounter
        ? Boolean(selectedEncounter.visible)
        : true,
    });

    setEditingTokenId(null);
    emitMapSync(campaignId);
  };

  if (allNpcs.length === 0) {
    return (
      <div className={styles.placeholderList}>
        <button className={styles.placeholderButton} disabled>
          No hay NPCs en el mapa actual
        </button>
      </div>
    );
  }

  return (
    <div className={styles.placeholderList}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <input
          value={query}
          onChange={e => setQuery(e.target.value)}
          placeholder="Buscar NPC o encuentro..."
          style={inputStyle}
        />

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
          {[
            ['all', `Todos ${stats.total}`],
            ['visible', `Visibles ${stats.visible}`],
            ['hidden', `Ocultos ${stats.hidden}`],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              style={{
                ...smallBtn,
                background: filter === id
                  ? 'rgba(200,150,60,0.35)'
                  : 'rgba(255,255,255,0.08)',
                fontSize: 10,
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 8 }}>
        <button
          type="button"
          onClick={() => setShowNpcList(v => !v)}
          className={styles.placeholderButton}
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            height: 30,
          }}
        >
          <span>NPCs del mapa</span>
          <span>{showNpcList ? '▴' : '▾'} {npcs.length}</span>
        </button>

        {showNpcList && (
          <div
            style={{
              marginTop: 6,
              maxHeight: 300,
              overflowY: 'auto',
              paddingRight: 4,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {npcs.length === 0 && (
              <button className={styles.placeholderButton} disabled>
                Sin resultados
              </button>
            )}

            {npcs.map(token => {
              const isVisible = token.isVisible ?? true;
              const isConfirming = confirmDeleteId === token._id;
              const isEditing = editingTokenId === token._id;
              const currentEncounterId = getTokenEncounterId(token, encounters);
              const encounterLabel = getTokenEncounterLabel(token, encounters);

              return (
                <div
                  key={token._id}
                  className={styles.placeholderButton}
                  style={{
                    height: 'auto',
                    minHeight: 42,
                    padding: '8px',
                    opacity: isVisible ? 1 : 0.65,
                    borderStyle: isVisible ? 'solid' : 'dashed',
                  }}
                >
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr auto auto',
                      gap: 6,
                      alignItems: 'center',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={token.name}
                      >
                        {isVisible ? '👁' : '🚫'} {token.name ?? 'NPC'}
                      </div>

                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => setEditingTokenId(token._id)}
                          title="Cambiar encuentro"
                          style={{
                            marginTop: 3,
                            padding: 0,
                            border: 0,
                            background: 'transparent',
                            color: 'inherit',
                            fontSize: 10,
                            opacity: 0.75,
                            cursor: 'pointer',
                            textAlign: 'left',
                          }}
                        >
                          encuentro: {encounterLabel}
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleVisible(token)}
                      title={isVisible ? 'Ocultar a jugadores' : 'Mostrar a jugadores'}
                      style={smallBtn}
                    >
                      {isVisible ? 'Ocultar' : 'Mostrar'}
                    </button>

                    {isConfirming ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(token)}
                        title="Confirmar eliminar"
                        style={{
                          ...smallBtn,
                          background: 'rgba(248,113,113,0.25)',
                        }}
                      >
                        ✓
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(token._id)}
                        title="Eliminar NPC"
                        style={smallBtn}
                      >
                        🗑
                      </button>
                    )}
                  </div>

                  {isEditing && (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr auto',
                        gap: 6,
                        marginTop: 8,
                      }}
                    >
                      <select
                        value={currentEncounterId}
                        autoFocus
                        style={inputStyle}
                        onChange={e => handleAssignEncounter(token, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') {
                            setEditingTokenId(null);
                          }
                        }}
                      >
                        <option value="">— Sin encuentro —</option>
                        {encounters.map(encounter => (
                          <option key={encounter._id} value={encounter._id}>
                            {encounter.name}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setEditingTokenId(null)}
                        title="Cancelar"
                        style={smallBtn}
                      >
                        ×
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div style={{ marginTop: 10 }}>
        <button
          type="button"
          onClick={() => setShowEncounters(v => !v)}
          className={styles.placeholderButton}
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            height: 30,
          }}
        >
          <span>Encuentros reales del mapa</span>
          <span>{showEncounters ? '▴' : '▾'} {encounters.length}</span>
        </button>

        {showEncounters && (
          <div
            style={{
              marginTop: 6,
              maxHeight: 180,
              overflowY: 'auto',
              paddingRight: 4,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            {encounters.length === 0 && (
              <button className={styles.placeholderButton} disabled>
                Este mapa no tiene encuentros creados. Crealos desde Tokens → Encuentros.
              </button>
            )}

            {encounters.map(encounter => (
              <div
                key={encounter._id}
                className={styles.placeholderButton}
                style={{
                  height: 'auto',
                  minHeight: 38,
                  padding: '8px',
                  display: 'grid',
                  gridTemplateColumns: '1fr auto',
                  gap: 6,
                  alignItems: 'center',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 12,
                      fontWeight: 700,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                    title={encounter.name}
                  >
                    {encounter.visible ? '👁' : '🚫'} {encounter.name}
                  </div>

                  <div style={{ fontSize: 10, opacity: 0.7 }}>
                    {tokenCountByEncounter[toId(encounter)] ?? 0} token(s) asignado(s)
                  </div>
                </div>

                <span style={{ fontSize: 10, opacity: 0.75 }}>
                  {encounter.visible ? 'Visible' : 'Oculto'}
                </span>
              </div>
            ))}

            {legacyGroupCount > 0 && (
              <p style={{ margin: 0, fontSize: 11, opacity: 0.65 }}>
                Hay {legacyGroupCount} NPC(s) con grupo legacy. Reasignalos a un encuentro real desde esta lista.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
