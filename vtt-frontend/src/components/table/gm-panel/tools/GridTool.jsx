// ── src/components/table/gm-panel/tools/GridTool.jsx ──────────
import { useState, useEffect } from 'react';
import { mapApi }      from '@/api/map.api';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';
import { IMAGE_CACHE } from '@/canvas/renderer';
import styles          from '@/components/table/MapManagerPanel.module.css';

export function GridTool({ campaignId, onClose }) {
  const {
    setActiveTool,
    clearGridCalibration, gridCalibration,
    setPreviewGrid, clearPreviewGrid,
    setGridMethod: setStoreGridMethod,
    addToast,
  } = useUiStore();
  const { activeMap, setActiveMap } = useMapStore();

  const [gridMethod, setGridMethod_] = useState('fixed');
  const [cellPx,     setCellPx]      = useState(64);
  const [moveImage,  setMoveImage]   = useState(false);

  const setGridMethod = (m) => { setGridMethod_(m); setStoreGridMethod(m); };

  const getImgDims = () => {
    const bgEntry = activeMap?.imageUrl ? IMAGE_CACHE[activeMap.imageUrl] : null;
    if (bgEntry?.ready) return { w: bgEntry.w, h: bgEntry.h };
    return null;
  };

  const cellCalc = (px) => {
    const dims = getImgDims();
    if (!dims) return { cols: activeMap?.cols ?? 30, rows: activeMap?.rows ?? 20 };
    return {
      cols: Math.max(1, Math.round(dims.w / px)),
      rows: Math.max(1, Math.round(dims.h / px)),
    };
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (gridCalibration?.result) {
      setPreviewGrid(gridCalibration.result.cols, gridCalibration.result.rows);
    }
  }, [gridCalibration?.result]);

  const handleApply = () => {
    if (gridMethod === 'cell') {
      const { cols, rows } = cellCalc(cellPx);
      setPreviewGrid(cols, rows);
    } else {
      if (gridCalibration?.result) {
        setPreviewGrid(gridCalibration.result.cols, gridCalibration.result.rows);
      }
    }
  };

  const handleSaveGrid = async () => {
    if (!activeMap) return;
    let cols, rows;
    if (gridMethod === 'cell') {
      ({ cols, rows } = cellCalc(cellPx));
    } else {
      if (!gridCalibration?.result) { addToast('Dibujá una celda primero', 'warning'); return; }
      cols = gridCalibration.result.cols;
      rows = gridCalibration.result.rows;
    }
    try {
      await mapApi.update(campaignId, activeMap._id, { cols, rows });
      setActiveMap({ ...activeMap, cols, rows });
      clearPreviewGrid();
      clearGridCalibration();
      setActiveTool('select');
      onClose();
      addToast('Grilla guardada', 'success');
    } catch {
      addToast('Error al guardar', 'error');
    }
  };

  const handleReset = () => {
    setCellPx(64);
    clearGridCalibration();
    clearPreviewGrid();
  };

  const handleMoveImage = () => {
    const next = !moveImage;
    setMoveImage(next);
    setActiveTool(next ? 'moveImage' : 'grid');
  };

  const previewCell = cellCalc(cellPx);

  return (
    <div className={styles.gridPopover}>
      <div className={styles.gridPopoverHeader}>
        <span>Ajustar grilla</span>
        <button className={styles.gridPopoverClose} onClick={onClose}>✕</button>
      </div>

      {/* Mover imagen */}
      <div className={styles.gridSection}>
        <div className={styles.gridMoveRow}>
          <span className={styles.gridSectionLabel}>Mover imagen</span>
          <button
            className={`${styles.gridToggleBtn} ${moveImage ? styles.gridToggleBtnOn : ''}`}
            onClick={handleMoveImage}
          >
            {moveImage ? 'ON' : 'OFF'}
          </button>
        </div>
        {moveImage && (
          <p className={styles.gridHint}>Arrastrá la imagen en el canvas. La grilla permanece fija.</p>
        )}
      </div>

      {/* Tabs de método */}
      <div className={styles.gridMethodTabs}>
        {[
          { id: 'fixed', label: 'Fijo' },
          { id: 'cell',  label: 'Por celda' },
          { id: 'free',  label: 'Libre' },
        ].map(m => (
          <button
            key={m.id}
            className={`${styles.gridMethodTab} ${gridMethod === m.id ? styles.gridMethodTabActive : ''}`}
            onClick={() => {
              setGridMethod(m.id);
              clearGridCalibration();
              clearPreviewGrid();
              setActiveTool('grid');
              setMoveImage(false);
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Método: Fijo */}
      {gridMethod === 'fixed' && (
        <div className={styles.gridSection}>
          <p className={styles.gridHint}>
            Arrastrá sobre <strong>una celda</strong> de la imagen. Se mantiene el ratio cuadrado y la grilla cubre toda la imagen.
          </p>
          {gridCalibration?.result ? (
            <div className={styles.gridCalibDone}>
              <span>✓ {gridCalibration.result.cols} × {gridCalibration.result.rows} — celda {gridCalibration.result.cellW}px</span>
              <button className={styles.gridRetry} onClick={clearGridCalibration}>↺</button>
            </div>
          ) : (
            <span className={styles.gridSpinnerSub}>Esperando drag en el canvas…</span>
          )}
        </div>
      )}

      {/* Método: Por celda */}
      {gridMethod === 'cell' && (
        <div className={styles.gridSection}>
          <p className={styles.gridHint}>Tamaño de celda cuadrada en píxeles. La grilla cubre toda la imagen.</p>
          <div className={styles.gridSpinnerRow}>
            <label className={styles.gridSpinnerLabel}>Celda (px)</label>
            <div className={styles.gridSpinnerCtrl}>
              <button onClick={() => setCellPx(p => Math.max(4, p - 4))}>−</button>
              <input
                type="number" min="4" max="512" step="4"
                value={cellPx}
                onChange={e => setCellPx(Math.max(4, Math.min(512, parseInt(e.target.value) || 4)))}
                className={styles.gridSpinnerInput}
              />
              <button onClick={() => setCellPx(p => Math.min(512, p + 4))}>+</button>
            </div>
            <span className={styles.gridSpinnerSub}>
              → {previewCell.cols} cols × {previewCell.rows} filas
            </span>
          </div>
        </div>
      )}

      {/* Método: Libre */}
      {gridMethod === 'free' && (
        <div className={styles.gridSection}>
          <p className={styles.gridHint}>
            Arrastrá sobre <strong>una celda</strong>. Sin restricción de proporción.
          </p>
          {gridCalibration?.result ? (
            <div className={styles.gridCalibDone}>
              <span>✓ {gridCalibration.result.cols} × {gridCalibration.result.rows} — {gridCalibration.result.cellW}×{gridCalibration.result.cellH}px</span>
              <button className={styles.gridRetry} onClick={clearGridCalibration}>↺</button>
            </div>
          ) : (
            <span className={styles.gridSpinnerSub}>Esperando drag en el canvas…</span>
          )}
        </div>
      )}

      <div className={styles.gridActions}>
        <button className={styles.gridResetBtn} onClick={handleReset}>Restablecer</button>
        <button className={styles.gridApplyBtn} onClick={handleApply}>Aplicar</button>
        <button className={styles.gridSaveBtn}  onClick={handleSaveGrid}>Guardar</button>
      </div>
    </div>
  );
}
