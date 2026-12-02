// ── src/components/table/map-manager/EditMapView.jsx ──────────
import { useState, useEffect } from 'react';
import { mapApi }      from '@/api/map.api';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';
import styles          from '@/components/table/MapManagerPanel.module.css';

const EDIT_TOOLS = [
  { id: 'bg',       icon: '🖼',  label: 'Cargar / cambiar imagen'   },
  { id: 'removebg', icon: '🚫',  label: 'Quitar imagen (default)'   },
  { id: 'grid',     icon: '⊞',   label: 'Ajustar imagen y grilla'   },
  { id: 'walls',    icon: '🧱',  label: 'Dibujar paredes y puertas' },
  { id: 'light',    icon: '💡',  label: 'Iluminación'               },
  { id: 'spawn',    icon: '🟢',  label: 'Zona Spawn jugadores'      },
  { id: 'npcspawn', icon: '🔴',  label: 'Zona Spawn NPCs'           },
  { id: 'assets',   icon: '📦',  label: 'Insertar assets 2D'        },
];

export function EditMapView({ campaignId, map, onBack, onClose, onUpdated }) {
  const {
    addToast, setPreviewGrid, clearPreviewGrid,
    setActiveTool: setUiTool, clearGridCalibration, gridCalibration,
  } = useUiStore();
  const { setActiveMap, activeMap } = useMapStore();

  const [form,       setForm]       = useState({ name: map.name, cols: map.cols, rows: map.rows });
  const [saving,     setSaving]     = useState(false);
  const [activeTool, setActiveTool] = useState(null);

  const handleSetTool = (id) => {
    const next = activeTool === id ? null : id;
    setActiveTool(next);
    setUiTool(next === 'grid' ? 'grid' : 'select');
    if (next !== 'grid') clearGridCalibration();
  };

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (gridCalibration?.result) {
      const { cols, rows } = gridCalibration.result;
      setForm(f => ({ ...f, cols, rows }));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridCalibration?.result]);

  useEffect(() => {
    setPreviewGrid(map.cols, map.rows);
    return () => { clearPreviewGrid(); clearGridCalibration(); setUiTool('select'); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await mapApi.update(campaignId, map._id, {
        name: form.name.trim(),
        cols: parseInt(form.cols),
        rows: parseInt(form.rows),
      });
      const updated = data.map ?? { ...map, ...form };
      clearPreviewGrid();
      onUpdated(updated);
      if (activeMap?._id === map._id) setActiveMap(updated);
      addToast('Mapa actualizado', 'success');
    } catch {
      addToast('Error al guardar', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleBack = () => { clearPreviewGrid(); onBack(); };

  return (
    <div className={styles.editView}>
      <div className={styles.dropHeader}>
        <button className={styles.backBtn} onClick={onBack}>‹</button>
        <span className={styles.dropTitle}>Editar: {map.name}</span>
        <button className={styles.dropClose} onClick={onClose}>✕</button>
      </div>

      <div className={styles.editWarning}>
        <span>⚠️</span>
        <span>Al editar, los tokens de jugadores pasan a Sala de Espera.</span>
      </div>

      <div className={styles.editToolbar}>
        {EDIT_TOOLS.map(t => (
          <button
            key={t.id}
            className={`${styles.editTool} ${activeTool === t.id ? styles.editToolActive : ''}`}
            onClick={() => handleSetTool(t.id)}
            title={t.label}
          >
            <span className={styles.editToolIcon}>{t.icon}</span>
            <span className={styles.editToolLabel}>{t.label}</span>
          </button>
        ))}
      </div>

      {activeTool === 'grid' && (
        <div className={styles.calibPanel}>
          {!gridCalibration?.result ? (
            <p className={styles.calibHint}>
              🖱 Arrastrá sobre <strong>una celda</strong> de la imagen para calibrar la grilla automáticamente.
            </p>
          ) : (
            <div className={styles.calibResult}>
              <span className={styles.calibResultTitle}>Resultado</span>
              <div className={styles.calibResultRow}><span>Columnas</span><strong>{gridCalibration.result.cols}</strong></div>
              <div className={styles.calibResultRow}><span>Filas</span><strong>{gridCalibration.result.rows}</strong></div>
              <div className={styles.calibResultRow}>
                <span>Celda</span>
                <strong>{gridCalibration.result.cellW} × {gridCalibration.result.cellH} px</strong>
              </div>
              <button className={styles.calibRetry} onClick={clearGridCalibration}>🔄 Volver a calibrar</button>
            </div>
          )}
        </div>
      )}

      <div className={styles.editForm}>
        <div className={styles.editField}>
          <label className={styles.editLabel}>Nombre</label>
          <input
            className={styles.editInput}
            value={form.name}
            onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
          />
        </div>
        <div className={styles.editRow}>
          <div className={styles.editField}>
            <label className={styles.editLabel}>Columnas</label>
            <input className={styles.editInput} type="number" min="5" max="200"
              value={form.cols}
              onChange={e => { setForm(f => ({ ...f, cols: e.target.value })); setPreviewGrid(e.target.value, form.rows); }}
            />
          </div>
          <div className={styles.editField}>
            <label className={styles.editLabel}>Filas</label>
            <input className={styles.editInput} type="number" min="5" max="200"
              value={form.rows}
              onChange={e => { setForm(f => ({ ...f, rows: e.target.value })); setPreviewGrid(form.cols, e.target.value); }}
            />
          </div>
        </div>
        <div className={styles.editActions}>
          <button className={styles.cancelBtn} onClick={handleBack}>Cancelar</button>
          <button className={styles.saveBtn} onClick={handleSave} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}
