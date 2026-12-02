// ── src/components/table/gm-panel/tools/maps/MapListView.jsx ──────────
import { useState, useEffect, useCallback } from 'react';

import { mapApi } from '@/api/map.api';
import { useMapStore } from '@/store/map.store';
import { useUiStore } from '@/store/ui.store';

import { EditMapView } from './EditMapView';

import styles from '@/components/table/MapManagerPanel.module.css';

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

export function MapListView({
  campaignId,
  isGM,
  embedded = false,
  onBack,
  onClose,
}) {
  const { addToast } = useUiStore();
  const activeMap = useMapStore(s => s.activeMap);
  const setActiveMap = useMapStore(s => s.setActiveMap);

  const [maps, setMaps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activating, setActivating] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [editingMap, setEditingMap] = useState(null);

  const fetchMaps = useCallback(async () => {
    setLoading(true);

    try {
      const { data } = await mapApi.list(campaignId);
      setMaps(data.maps ?? []);
    } catch {
      addToast('Error al cargar los mapas', 'error');
    } finally {
      setLoading(false);
    }
  }, [campaignId, addToast]);

  useEffect(() => {
    fetchMaps();
  }, [fetchMaps]);

  const handleActivate = async (map) => {
    if (activating) return;

    setActivating(map._id);

    try {
      await mapApi.activate(campaignId, map._id);
      setActiveMap(map);
      addToast(`"${map.name}" activado`, 'success');
      onClose?.();
    } catch {
      addToast('Error al activar el mapa', 'error');
    } finally {
      setActivating(null);
    }
  };

  const handleDelete = async (mapId) => {
    if (deleting) return;

    setDeleting(mapId);
    setConfirmDel(null);

    try {
      await mapApi.remove(campaignId, mapId);
      setMaps(prev => prev.filter(m => m._id !== mapId));
      addToast('Mapa eliminado', 'success');
    } catch {
      addToast('Error al eliminar el mapa', 'error');
    } finally {
      setDeleting(null);
    }
  };

  if (editingMap) {
    return (
      <EditMapView
        campaignId={campaignId}
        map={editingMap}
        onBack={() => setEditingMap(null)}
        onClose={onClose}
        onUpdated={(updated) => {
          setMaps(prev => prev.map(m => sameId(m._id, updated._id) ? updated : m));
          setEditingMap(null);
        }}
      />
    );
  }

  return (
    <div className={styles.listView}>
      {!embedded && (
        <div className={styles.dropHeader}>
          <button className={styles.backBtn} onClick={onBack}>‹</button>
          <span className={styles.dropTitle}>Mapas cargados</span>
          <button className={styles.dropClose} onClick={onClose}>✕</button>
        </div>
      )}

      {embedded && (
        <div
          style={{
            padding: '0 10px 6px',
            color: 'var(--gold-bright, #f0c040)',
            fontVariant: 'small-caps',
            fontWeight: 700,
            letterSpacing: '.04em',
          }}
        >
          Mapas cargados
        </div>
      )}

      <div className={styles.mapList}>
        {loading && (
          <div className={styles.emptyState}>
            <span className={styles.spinner} />
            <span>Cargando…</span>
          </div>
        )}

        {!loading && maps.length === 0 && (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>🗺</span>
            <p>No hay mapas cargados aún.</p>
          </div>
        )}

        {!loading && maps.map(map => {
          const isActive = sameId(activeMap?._id, map._id);
          const isBusy = activating === map._id || deleting === map._id;

          return (
            <div
              key={map._id}
              className={`${styles.mapCard} ${isActive ? styles.mapCardActive : ''}`}
            >
              <div className={styles.mapThumb}>
                {map.imageUrl ? (
                  <img
                    src={map.imageUrl}
                    alt={map.name}
                    className={styles.thumbImg}
                  />
                ) : (
                  <span className={styles.thumbPlaceholder}>🗺</span>
                )}

                {isActive && (
                  <span className={styles.activeCorner}>EN USO</span>
                )}
              </div>

              <div className={styles.mapCardInfo}>
                <span className={styles.mapCardName}>
                  {map.name}
                </span>

                <span className={styles.mapCardMeta}>
                  {map.cols} × {map.rows} celdas
                  {map.isDefault ? ' · Sala de Espera' : ''}
                </span>
              </div>

              {isGM && (
                <div className={styles.mapCardActions}>
                  {!isActive && (
                    <button
                      className={styles.actionBtnActivate}
                      onClick={() => handleActivate(map)}
                      disabled={isBusy}
                      title="Activar mapa"
                    >
                      {activating === map._id ? '…' : '▶'}
                    </button>
                  )}

                  <button
                    className={styles.actionBtnActivate}
                    onClick={() => setEditingMap(map)}
                    disabled={isBusy}
                    title="Editar mapa"
                  >
                    ✏️
                  </button>

                  {confirmDel === map._id ? (
                    <div className={styles.confirmRow}>
                      <button
                        className={styles.confirmYes}
                        onClick={() => handleDelete(map._id)}
                        disabled={isBusy}
                      >
                        {deleting === map._id ? '…' : '✓'}
                      </button>

                      <button
                        className={styles.confirmNo}
                        onClick={() => setConfirmDel(null)}
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      className={styles.actionBtnDelete}
                      onClick={() => setConfirmDel(map._id)}
                      disabled={isBusy || isActive}
                      title={isActive ? 'No se puede eliminar el mapa activo' : 'Eliminar'}
                    >
                      🗑
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
