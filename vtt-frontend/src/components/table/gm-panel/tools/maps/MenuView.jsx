// ── src/components/table/map-manager/MenuView.jsx ─────────────
import { useState } from 'react';
import { mapApi }      from '@/api/map.api';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';
import { emitPartyTransfer } from '@/socket/emitters';
import styles          from '@/components/table/MapManagerPanel.module.css';

export function MenuView({ isGM, campaignId, onSelectList, onSelectCreate, onSelectPartyTransfer, onClose }) {
  const { activeMap } = useMapStore();
  const { addToast }                = useUiStore();
  const [loadingWaiting, setLoadingWaiting] = useState(false);

  const handleWaitingRoom = async () => {
    setLoadingWaiting(true);
    try {
      const { data } = await mapApi.list(campaignId);
      const maps = data.maps ?? [];
      const waitingMap = maps.find(m => m.isDefault || m.name === 'Sala de Espera');
      if (!waitingMap) { addToast('No se encontró el mapa Sala de Espera', 'error'); return; }
      if (activeMap?._id === waitingMap._id) { addToast('Ya estás en la Sala de Espera', 'info'); onClose(); return; }
      emitPartyTransfer(campaignId, waitingMap._id, 0, 0);
      addToast('Party enviada a Sala de Espera', 'success');
      onClose();
    } catch {
      addToast('Error al cambiar a Sala de Espera', 'error');
    } finally {
      setLoadingWaiting(false);
    }
  };

  return (
    <div className={styles.menuRoot}>
      <div className={styles.dropHeader}>
        <span className={styles.dropTitle}>🗺 Gestión de Mapas</span>
        <button className={styles.dropClose} onClick={onClose}>✕</button>
      </div>

      <div className={styles.menuItems}>
        <button className={styles.menuItem} onClick={handleWaitingRoom} disabled={loadingWaiting}>
          <span className={styles.menuIcon}>🏠</span>
          <div className={styles.menuItemText}>
            <span className={styles.menuItemLabel}>Sala de Espera</span>
            <span className={styles.menuItemDesc}>Mover jugadores al mapa default</span>
          </div>
          {loadingWaiting && <span className={styles.menuSpinner} />}
        </button>

        {isGM && (
          <button className={styles.menuItem} onClick={onSelectPartyTransfer}>
            <span className={styles.menuIcon}>🚪</span>
            <div className={styles.menuItemText}>
              <span className={styles.menuItemLabel}>Mover party a…</span>
              <span className={styles.menuItemDesc}>Enviar jugadores a un mapa y spawn</span>
            </div>
            <span className={styles.menuChevron}>›</span>
          </button>
        )}

        <button className={styles.menuItem} onClick={onSelectList}>
          <span className={styles.menuIcon}>📋</span>
          <div className={styles.menuItemText}>
            <span className={styles.menuItemLabel}>Mapas Cargados</span>
            <span className={styles.menuItemDesc}>Activar, editar o eliminar mapas</span>
          </div>
          <span className={styles.menuChevron}>›</span>
        </button>

        {isGM && (
          <button className={styles.menuItem} onClick={onSelectCreate}>
            <span className={styles.menuIcon}>➕</span>
            <div className={styles.menuItemText}>
              <span className={styles.menuItemLabel}>Crear Nuevo Mapa</span>
              <span className={styles.menuItemDesc}>Cargar imagen y configurar grilla</span>
            </div>
            <span className={styles.menuChevron}>›</span>
          </button>
        )}
      </div>

      {activeMap && (
        <div className={styles.currentMapBadge}>
          <span className={styles.activeDot} />
          <span className={styles.currentMapName}>{activeMap.name}</span>
        </div>
      )}
    </div>
  );
}
