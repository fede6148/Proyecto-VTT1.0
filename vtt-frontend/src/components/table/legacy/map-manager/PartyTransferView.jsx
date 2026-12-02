// ── src/components/table/map-manager/PartyTransferView.jsx ────
import { useEffect, useMemo, useState } from 'react';
import { mapApi } from '@/api/map.api';
import { emitPartyTransfer } from '@/socket/emitters';
import { useMapStore } from '@/store/map.store';
import { useUiStore } from '@/store/ui.store';
import styles from '../MapManagerPanel.module.css';

const toId = (value) => String(value?._id ?? value?.id ?? value ?? '');

const normalizeMaps = (data) => data?.maps ?? data ?? [];

const getDefaultSpawn = (map) => ({
  col: Number(map?.spawnCol ?? map?.spawn?.col ?? map?.settings?.spawn?.col ?? 0),
  row: Number(map?.spawnRow ?? map?.spawn?.row ?? map?.settings?.spawn?.row ?? 0),
});

export function PartyTransferView({ campaignId, onBack, onClose }) {
  const { activeMap } = useMapStore();
  const { addToast } = useUiStore();

  const [maps, setMaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [selectedMapId, setSelectedMapId] = useState('');
  const [col, setCol] = useState(0);
  const [row, setRow] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const loadMaps = async () => {
      setLoading(true);
      try {
        const { data } = await mapApi.list(campaignId);
        if (cancelled) return;

        const list = normalizeMaps(data);
        setMaps(list);

        const waiting = list.find(m => m.isDefault || m.name === 'Sala de Espera');
        const initial = waiting ?? list.find(m => toId(m) !== toId(activeMap)) ?? list[0];

        if (initial) {
          const spawn = getDefaultSpawn(initial);
          setSelectedMapId(toId(initial));
          setCol(spawn.col);
          setRow(spawn.row);
        }
      } catch (err) {
        console.error('[PartyTransferView] Error cargando mapas:', err);
        addToast('Error al cargar mapas', 'error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadMaps();
    return () => { cancelled = true; };
  }, [campaignId, activeMap, addToast]);

  const selectedMap = useMemo(
    () => maps.find(m => toId(m) === String(selectedMapId)),
    [maps, selectedMapId]
  );

  const waitingMap = useMemo(
    () => maps.find(m => m.isDefault || m.name === 'Sala de Espera'),
    [maps]
  );

  const handleSelectMap = (mapId) => {
    const map = maps.find(m => toId(m) === String(mapId));
    const spawn = getDefaultSpawn(map);
    setSelectedMapId(mapId);
    setCol(spawn.col);
    setRow(spawn.row);
  };

  const handleWaitingRoom = () => {
    if (!waitingMap) {
      addToast('No se encontró la Sala de Espera', 'error');
      return;
    }
    handleSelectMap(toId(waitingMap));
  };

const handleTransfer = async () => {
  if (!selectedMapId) {
    addToast('Elegí un mapa destino', 'error');
    return;
  }

  const spawnCol = Number.parseInt(col, 10);
  const spawnRow = Number.parseInt(row, 10);

  if (Number.isNaN(spawnCol) || Number.isNaN(spawnRow)) {
    addToast('Spawn inválido', 'error');
    return;
  }

  console.log('[PARTY TRANSFER FRONTEND]', {
    campaignId,
    selectedMapId,
    selectedMapName: selectedMap?.name,
    spawnCol,
    spawnRow,
  });

  setSending(true);

  try {
    emitPartyTransfer(campaignId, selectedMapId, spawnCol, spawnRow);

    addToast(
      `Party enviada a ${selectedMap?.name ?? 'mapa destino'}`,
      'success'
    );

    onClose();
  } catch (err) {
    console.error('[PartyTransferView] Error enviando party:', err);
    addToast('Error al mover la party', 'error');
  } finally {
    setSending(false);
  }
};
  return (
    <div className={styles.transferView}>
      <div className={styles.dropHeader}>
        <button className={styles.backBtn} onClick={onBack}>‹</button>
        <span className={styles.dropTitle}>Mover party a…</span>
        <button className={styles.dropClose} onClick={onClose}>✕</button>
      </div>

      <div className={styles.transferBody}>
        <p className={styles.transferHint}>
          Mueve todos los tokens de jugador al mapa elegido. No activa el mapa ni interrumpe la edición del GM.
        </p>

        {loading ? (
          <div className={styles.transferLoading}>
            <span className={styles.spinner} />
            <span>Cargando mapas…</span>
          </div>
        ) : (
          <>
            <label className={styles.transferLabel}>Mapa destino</label>
            <select
              className={styles.transferSelect}
              value={selectedMapId}
              onChange={e => handleSelectMap(e.target.value)}
            >
              {maps.map(map => (
                <option key={toId(map)} value={toId(map)}>
                  {map.name}{map.isDefault ? ' — Sala de Espera' : ''}
                </option>
              ))}
            </select>

            <div className={styles.transferQuickActions}>
              <button
                type="button"
                className={styles.transferSecondaryBtn}
                onClick={handleWaitingRoom}
                disabled={!waitingMap}
              >
                🏠 Usar Sala de Espera
              </button>
              <button
                type="button"
                className={styles.transferSecondaryBtn}
                onClick={() => {
                  const spawn = getDefaultSpawn(selectedMap);
                  setCol(spawn.col);
                  setRow(spawn.row);
                }}
              >
                🟢 Usar spawn guardado
              </button>
            </div>

            <div className={styles.transferRow}>
              <div className={styles.transferField}>
                <label className={styles.transferLabel}>Spawn col</label>
                <input
                  className={styles.transferInput}
                  type="number"
                  min="0"
                  value={col}
                  onChange={e => setCol(e.target.value)}
                />
              </div>
              <div className={styles.transferField}>
                <label className={styles.transferLabel}>Spawn row</label>
                <input
                  className={styles.transferInput}
                  type="number"
                  min="0"
                  value={row}
                  onChange={e => setRow(e.target.value)}
                />
              </div>
            </div>

            <div className={styles.transferSummary}>
              <strong>Destino:</strong> {selectedMap?.name ?? 'Sin mapa'} · <strong>Spawn:</strong> {col}, {row}
            </div>
          </>
        )}
      </div>

      <div className={styles.transferActions}>
        <button className={styles.cancelBtn} onClick={onBack}>Cancelar</button>
        <button
          className={styles.saveBtn}
          onClick={handleTransfer}
          disabled={loading || sending || !selectedMapId}
        >
          {sending ? 'Moviendo…' : 'Mover party'}
        </button>
      </div>
    </div>
  );
}
