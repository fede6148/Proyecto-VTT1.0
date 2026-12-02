// ── src/components/table/gm-panel/tools/maps/PartyTransferView.jsx ────
import { useEffect, useMemo, useState } from 'react';

import { mapApi } from '@/api/map.api';
import {
  emitMapSync,
  emitPartyTransfer,
  emitTokenListOwned,
} from '@/socket/emitters';

import { useMapStore } from '@/store/map.store';
import { useUiStore } from '@/store/ui.store';

import styles from '@/components/table/MapManagerPanel.module.css';

const toId = (value) => String(value?._id ?? value?.id ?? value ?? '');
const sameId = (a, b) => String(a ?? '') === String(b ?? '');
const normalizeMaps = (data) => data?.maps ?? data ?? [];

const getMapSize = (map) => ({
  cols: Math.max(1, Number(map?.cols ?? 1)),
  rows: Math.max(1, Number(map?.rows ?? 1)),
});

const centerSpawn = (map) => {
  const { cols, rows } = getMapSize(map);

  return {
    col: Math.max(0, Math.floor(cols / 2)),
    row: Math.max(0, Math.floor(rows / 2)),
  };
};

const clampSpawn = (map, spawn) => {
  const { cols, rows } = getMapSize(map);

  return {
    col: Math.max(0, Math.min(cols - 1, Number.parseInt(spawn?.col, 10) || 0)),
    row: Math.max(0, Math.min(rows - 1, Number.parseInt(spawn?.row, 10) || 0)),
  };
};

const readLocalSpawn = (campaignId, mapId) => {
  if (!campaignId || !mapId) return null;

  try {
    const raw = localStorage.getItem(`vtt:spawnArea:${campaignId}:${mapId}`);
    if (!raw) return null;

    const parsed = JSON.parse(raw);

    if (
      parsed &&
      Number.isFinite(Number(parsed.col)) &&
      Number.isFinite(Number(parsed.row))
    ) {
      return {
        col: Number(parsed.col),
        row: Number(parsed.row),
      };
    }
  } catch { /* noop */ }

  return null;
};

const resolveSpawn = (campaignId, map, mapId = null) => {
  const id = mapId ?? toId(map);
  const local = readLocalSpawn(campaignId, id);

  if (local) {
    return clampSpawn(map, local);
  }

  const fallback = centerSpawn(map);

  const col = Number(
    map?.spawnCol ??
    map?.spawn?.col ??
    map?.settings?.spawn?.col ??
    fallback.col
  );

  const row = Number(
    map?.spawnRow ??
    map?.spawn?.row ??
    map?.settings?.spawn?.row ??
    fallback.row
  );

  return clampSpawn(map, {
    col: Number.isFinite(col) ? col : fallback.col,
    row: Number.isFinite(row) ? row : fallback.row,
  });
};

const getOwnerName = (token) => {
  const owner = token?.ownerId;

  if (!owner) return 'Sin dueño';

  if (typeof owner === 'string') {
    return owner.slice(0, 8);
  }

  return owner.username ??
    owner.name ??
    owner.email ??
    String(owner._id ?? owner.id ?? '').slice(0, 8);
};

const getAvatarText = (token) =>
  String(token?.name ?? '?').trim().slice(0, 1).toUpperCase();

export function PartyTransferView({ campaignId, onBack, onClose }) {
  const activeMap = useMapStore(s => s.activeMap);
  const currentMapTokens = useMapStore(s => s.tokens);

  const addToast = useUiStore(s => s.addToast);
  const startSpawnAreaSelection = useUiStore(s => s.startSpawnAreaSelection);

  const [maps, setMaps] = useState([]);
  const [partyTokens, setPartyTokens] = useState([]);
  const [selectedTokenIds, setSelectedTokenIds] = useState([]);

  const [loadingMaps, setLoadingMaps] = useState(true);
  const [loadingTokens, setLoadingTokens] = useState(true);
  const [sending, setSending] = useState(false);
  const [choosingSpawn, setChoosingSpawn] = useState(false);

  const [selectedMapId, setSelectedMapId] = useState('');
  const [mapDropdownOpen, setMapDropdownOpen] = useState(false);

  const activeMapId = toId(activeMap);

  useEffect(() => {
    let cancelled = false;

    const loadMaps = async () => {
      setLoadingMaps(true);

      try {
        const { data } = await mapApi.list(campaignId);

        if (cancelled) return;

        const list = normalizeMaps(data);
        setMaps(list);

        const initial =
          list.find(m => m.isDefault || m.name === 'Sala de Espera') ??
          list.find(m => !sameId(toId(m), toId(activeMap))) ??
          list[0];

        if (initial) {
          setSelectedMapId(toId(initial));
        }
      } catch (err) {
        console.error('[PartyTransferView] Error cargando mapas:', err);
        addToast('Error al cargar mapas. Es posible que la sesión haya expirado.', 'error');
      } finally {
        if (!cancelled) setLoadingMaps(false);
      }
    };

    loadMaps();

    return () => {
      cancelled = true;
    };
  }, [campaignId, activeMap, addToast]);

  useEffect(() => {
    let cancelled = false;

    setLoadingTokens(true);

    emitTokenListOwned(campaignId, null, (res) => {
      if (cancelled) return;

      if (!res?.ok) {
        addToast(res?.error ?? 'Error al cargar tokens de party', 'error');
        setPartyTokens([]);
        setSelectedTokenIds([]);
        setLoadingTokens(false);
        return;
      }

      const tokens = (res.tokens ?? [])
        .filter(token => token?.isPlayerToken)
        .sort((a, b) => {
          const mapCompare = String(a.mapId ?? '').localeCompare(String(b.mapId ?? ''));
          if (mapCompare !== 0) return mapCompare;
          return String(a.name ?? '').localeCompare(String(b.name ?? ''));
        });

      setPartyTokens(tokens);
      setSelectedTokenIds(tokens.map(token => toId(token)));
      setLoadingTokens(false);
    });

    return () => {
      cancelled = true;
    };
  }, [campaignId, addToast]);

  const selectedMap = useMemo(
    () => maps.find(m => sameId(toId(m), selectedMapId)),
    [maps, selectedMapId]
  );

  const selectedSpawn = useMemo(
    () => resolveSpawn(campaignId, selectedMap, selectedMapId),
    [campaignId, selectedMap, selectedMapId]
  );

  const refreshSelectedMap = async (mapId = selectedMapId) => {
    if (!mapId) return null;

    try {
      const { data } = await mapApi.getOne(campaignId, mapId);
      const freshMap = data.map ?? data;

      setMaps(prev => {
        const exists = prev.some(map => sameId(toId(map), toId(freshMap)));

        if (!exists) return [...prev, freshMap];

        return prev.map(map =>
          sameId(toId(map), toId(freshMap))
            ? { ...map, ...freshMap }
            : map
        );
      });

      return freshMap;
    } catch (err) {
      console.warn('[PartyTransferView] No se pudo refrescar mapa destino:', err);
      return null;
    }
  };

  const currentMapPartyTokens = useMemo(() => {
    const ids = new Set(
      Object.values(currentMapTokens ?? {})
        .filter(token => token?.isPlayerToken)
        .map(token => toId(token))
    );

    return partyTokens.filter(token => ids.has(toId(token)));
  }, [currentMapTokens, partyTokens]);

  const selectedCount = selectedTokenIds.length;
  const allSelected = partyTokens.length > 0 && selectedCount === partyTokens.length;
  const loading = loadingMaps || loadingTokens;

  const handleChooseSpawnArea = async () => {
    if (!selectedMap) {
      addToast('Elegí un mapa destino', 'error');
      return;
    }

    const freshMap = await refreshSelectedMap(toId(selectedMap));
    const mapForSelection = freshMap ?? selectedMap;
    const spawn = resolveSpawn(campaignId, mapForSelection, toId(mapForSelection));

    setChoosingSpawn(true);

    try {
      startSpawnAreaSelection({
        campaignId,
        mapId: toId(mapForSelection),
        mapName: mapForSelection.name,
        spawn,
      });

      if (!sameId(activeMapId, toId(mapForSelection))) {
        await mapApi.activate(campaignId, toId(mapForSelection));
      }

      emitMapSync(campaignId);

      addToast(
        `Doble click en ${mapForSelection.name} para guardar el Spawn Area.`,
        'info',
        6500
      );

      onClose?.();
    } catch (err) {
      console.error('[PartyTransferView] Error activando mapa para Spawn Area:', err);
      addToast('No se pudo abrir el mapa destino para elegir Spawn Area.', 'error');
    } finally {
      setChoosingSpawn(false);
    }
  };

  const toggleToken = (tokenId) => {
    setSelectedTokenIds(prev => {
      const id = String(tokenId);

      if (prev.includes(id)) {
        return prev.filter(existing => existing !== id);
      }

      return [...prev, id];
    });
  };

  const selectAll = () =>
    setSelectedTokenIds(partyTokens.map(token => toId(token)));

  const selectNone = () =>
    setSelectedTokenIds([]);

  const selectCurrentMapTokens = () =>
    setSelectedTokenIds(currentMapPartyTokens.map(token => toId(token)));

  const handleTransfer = async ({ transferAll = false } = {}) => {
    if (!selectedMapId) {
      addToast('Elegí un mapa destino', 'error');
      return;
    }

    const tokenIds = transferAll ? null : selectedTokenIds;

    if (!transferAll && (!Array.isArray(tokenIds) || tokenIds.length === 0)) {
      addToast('Seleccioná al menos un token de jugador', 'error');
      return;
    }

    const freshMap = await refreshSelectedMap(selectedMapId);
    const mapForTransfer = freshMap ?? selectedMap;
    const spawn = resolveSpawn(campaignId, mapForTransfer, selectedMapId);

    console.log('[PARTY TRANSFER USING SPAWN]', {
      campaignId,
      selectedMapId,
      mapName: mapForTransfer?.name,
      spawn,
      localSpawn: readLocalSpawn(campaignId, selectedMapId),
      backendSpawn: {
        spawnCol: mapForTransfer?.spawnCol,
        spawnRow: mapForTransfer?.spawnRow,
        settingsSpawn: mapForTransfer?.settings?.spawn,
      },
      tokenIds,
      transferAll,
    });

    setSending(true);

    emitPartyTransfer(
      campaignId,
      selectedMapId,
      spawn.col,
      spawn.row,
      tokenIds,
      (res) => {
        setSending(false);

        if (!res?.ok) {
          addToast(res?.error ?? 'Error al mover jugadores', 'error');
          return;
        }

        const movedCount = res.tokens?.length ?? (
          transferAll ? partyTokens.length : tokenIds.length
        );

        addToast(
          `${movedCount} token(s) enviados a ${mapForTransfer?.name ?? 'mapa destino'}`,
          'success'
        );

        emitMapSync(campaignId);
        onClose?.();
      }
    );
  };

  const renderTokenRow = (token) => {
    const id = toId(token);
    const checked = selectedTokenIds.includes(id);
    const ownerName = getOwnerName(token);
    const onCurrentMap = sameId(token.mapId, activeMapId);

    return (
      <label
        key={id}
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto 34px 1fr auto',
          alignItems: 'center',
          gap: 8,
          padding: '4px 7px',
          borderRadius: 9,
          border: checked
            ? '1px solid rgba(200,150,60,.55)'
            : '1px solid rgba(255,255,255,.10)',
          background: checked
            ? 'rgba(200,150,60,.12)'
            : 'rgba(0,0,0,.20)',
          cursor: 'pointer',
        }}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={() => toggleToken(id)}
        />

        <span
          style={{
            width: 30,
            height: 30,
            borderRadius: 999,
            overflow: 'hidden',
            display: 'grid',
            placeItems: 'center',
            background: 'rgba(255,255,255,.08)',
            border: '1px solid rgba(255,255,255,.12)',
            fontWeight: 800,
            fontSize: 12,
          }}
        >
          {token.imageUrl ? (
            <img
              src={token.imageUrl}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : getAvatarText(token)}
        </span>

        <span style={{ minWidth: 0 }}>
          <strong
            style={{
              display: 'block',
              fontSize: 11,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {token.name ?? 'Token'}
          </strong>

          <small style={{ opacity: 0.68 }}>
            {ownerName}
          </small>
        </span>

        {onCurrentMap && (
          <span
            title="Está en el mapa activo"
            style={{
              fontSize: 10,
              padding: '2px 5px',
              borderRadius: 999,
              background: 'rgba(74,222,128,.16)',
              border: '1px solid rgba(74,222,128,.28)',
            }}
          >
            activo
          </span>
        )}
      </label>
    );
  };

  return (
    <div
      className={styles.transferView}
      style={{
        height: '100%',
        maxHeight: 'calc(100vh - 170px)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div
        className={styles.transferBody}
        style={{
          flex: '1 1 auto',
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        <p
          className={styles.transferHint}
          style={{ background: 'transparent', border: 0, padding: 0 }}
        >
          Elegí el mapa destino y los tokens a mover. “Elegir Area Spawn”
          abre el mapa real para definir el punto de llegada; no mueve tokens.
        </p>

        {loading ? (
          <div className={styles.transferLoading}>
            <span className={styles.spinner} />
            <span>Cargando mapas y tokens…</span>
          </div>
        ) : (
          <>
            <label className={styles.transferLabel}>Mapa destino</label>

            <div
              style={{
                position: 'relative',
                marginBottom: 8,
              }}
            >
              <button
                type="button"
                className={styles.transferSelect}
                onClick={() => setMapDropdownOpen(open => !open)}
                title="Elegí el mapa al que querés enviar los tokens seleccionados."
                style={{
                  width: '100%',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <span
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {selectedMap?.name ?? 'Elegir mapa'}
                  {selectedMap?.isDefault ? ' — Sala de Espera' : ''}
                </span>
                <span style={{ opacity: 0.75 }}>⌄</span>
              </button>

              {mapDropdownOpen && (
                <div
                  role="listbox"
                  style={{
                    position: 'absolute',
                    zIndex: 50,
                    top: 'calc(100% + 4px)',
                    left: 0,
                    right: 0,
                    maxHeight: 190,
                    overflowY: 'auto',
                    padding: 4,
                    borderRadius: 10,
                    border: '1px solid rgba(200,150,60,.45)',
                    background: 'var(--bg-elevated, #22222f)',
                    boxShadow: '0 14px 32px rgba(0,0,0,.55)',
                  }}
                >
                  {maps.map(map => {
                    const id = toId(map);
                    const selected = sameId(id, selectedMapId);

                    return (
                      <button
                        key={id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setSelectedMapId(id);
                          setMapDropdownOpen(false);
                        }}
                        title={`Elegir mapa destino: ${map.name}`}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          padding: '7px 9px',
                          borderRadius: 8,
                          border: selected
                            ? '1px solid rgba(200,150,60,.55)'
                            : '1px solid transparent',
                          background: selected
                            ? 'rgba(200,150,60,.16)'
                            : 'transparent',
                          color: 'var(--text-primary, #f4f1ff)',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <span
                          style={{
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {map.name}
                        </span>

                        {map.isDefault && (
                          <small style={{ opacity: 0.7, flex: '0 0 auto' }}>
                            Espera
                          </small>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div
              style={{
                marginTop: 8,
                display: 'grid',
                gridTemplateColumns: '1fr',
                gap: 6,
              }}
            >
              <button
                type="button"
                className={styles.saveBtn}
                onClick={handleChooseSpawnArea}
                disabled={!selectedMap || choosingSpawn}
              >
                {choosingSpawn ? 'Abriendo mapa…' : '📍 Elegir Area Spawn en mapa'}
              </button>

              <div className={styles.transferSummary}>
                <strong>Spawn Area actual:</strong>{' '}
                {selectedMap?.name ?? 'Sin mapa'} · {selectedSpawn.col}, {selectedSpawn.row}
              </div>
            </div>

            <div style={{ marginTop: 10 }}>
              <label className={styles.transferLabel}>Tokens de jugador</label>

              <div
                style={{
                  marginTop: 6,
                  marginBottom: 7,
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: 5,
                }}
              >
                <button
                  type="button"
                  className={styles.transferSecondaryBtn}
                  onClick={allSelected ? selectNone : selectAll}
                  disabled={partyTokens.length === 0}
                  title={
                    allSelected
                      ? 'Deselecciona todos los tokens de jugador.'
                      : 'Selecciona todos los tokens de jugador disponibles.'
                  }
                >
                  {allSelected ? 'Ninguno' : 'Todos'}
                </button>

                <button
                  type="button"
                  className={styles.transferSecondaryBtn}
                  onClick={selectCurrentMapTokens}
                  disabled={currentMapPartyTokens.length === 0}
                  title="Selecciona solo los tokens de jugador que están en el mapa activo actual."
                >
                  Mapa activo
                </button>

                <button
                  type="button"
                  className={styles.transferSecondaryBtn}
                  onClick={selectNone}
                  disabled={selectedCount === 0}
                  title="Quita toda la selección manual de tokens."
                >
                  Limpiar
                </button>
              </div>

              {partyTokens.length === 0 ? (
                <p className={styles.transferHint}>No hay tokens de jugador creados todavía.</p>
              ) : (
                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    maxHeight: 260,
                    overflowY: 'auto',
                    paddingRight: 4,
                  }}
                >
                  {partyTokens.map(renderTokenRow)}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <div
        className={styles.transferActions}
        style={{
          flex: '0 0 auto',
        }}
      >
        <button
          className={styles.cancelBtn}
          onClick={onBack}
          title="Cerrar el panel de transferencia y volver al panel de jugadores."
        >
          Volver
        </button>

        <button
          className={styles.transferSecondaryBtn}
          onClick={() => handleTransfer({ transferAll: true })}
          disabled={loading || sending || !selectedMapId || partyTokens.length === 0}
        >
          Toda la party
        </button>

        <button
          className={styles.saveBtn}
          onClick={() => handleTransfer({ transferAll: false })}
          disabled={loading || sending || !selectedMapId || selectedCount === 0}
          title="Mueve solamente los tokens marcados con checkbox al mapa destino."
        >
          {sending ? 'Moviendo…' : `Mover ${selectedCount}`}
        </button>
      </div>
    </div>
  );
}
