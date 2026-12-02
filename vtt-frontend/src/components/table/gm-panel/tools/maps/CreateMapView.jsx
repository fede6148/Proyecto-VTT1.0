// ── src/components/table/map-manager/CreateMapView.jsx ────────
import { useState, useEffect, useRef } from 'react';
import { mapApi }      from '@/api/map.api';
import { assetApi }    from '@/api/asset.api';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';
import styles          from '@/components/table/MapManagerPanel.module.css';

export function CreateMapView({ campaignId, onBack, onClose }) {
  const { addToast, setPreviewGrid, clearPreviewGrid } = useUiStore();
  const setActiveMap = useMapStore(s => s.setActiveMap);
  const fileRef      = useRef(null);

  const [form,         setForm]        = useState({ name: '', cols: 30, rows: 20 });
  const [loading,      setLoading]     = useState(false);
  const [error,        setError]       = useState('');
  const [activateAfter,setActivate]    = useState(true);
  const [imgFile,      setImgFile]     = useState(null);
  const [imgPreview,   setImgPreview]  = useState(null);
  const [draggingImg,  setDraggingImg] = useState(false);

  useEffect(() => {
    setPreviewGrid(30, 20);
    return () => clearPreviewGrid();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFile = (file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setImgFile(file);
    const reader = new FileReader();
    reader.onload = (e) => setImgPreview(e.target.result);
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDraggingImg(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleFile(file);
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) { setError('El nombre es obligatorio'); return; }
    setError('');
    setLoading(true);
    try {
      const { data } = await mapApi.create(campaignId, {
        name: form.name.trim(),
        cols: parseInt(form.cols),
        rows: parseInt(form.rows),
      });
      const map = data.map;

      if (imgFile) {
        try {
          const { data: assetData } = await assetApi.upload(campaignId, imgFile, 'map');
          const imageUrl = assetData.asset?.url ?? assetData.url;
          await mapApi.update(campaignId, map._id, { imageUrl });
          map.imageUrl = imageUrl;
        } catch {
          addToast('Mapa creado, pero falló la subida de imagen', 'warning');
        }
      }

      if (activateAfter) {
        await mapApi.activate(campaignId, map._id);
        setActiveMap(map);
        addToast(`"${map.name}" creado y activado`, 'success');
      } else {
        addToast(`"${map.name}" creado`, 'success');
      }

      onClose();
      clearPreviewGrid();
    } catch (err) {
      setError(err.response?.data?.error ?? 'Error al crear el mapa');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.createView}>
      <div className={styles.dropHeader}>
        <button className={styles.backBtn} onClick={onBack}>‹</button>
        <span className={styles.dropTitle}>Nuevo Mapa</span>
        <button className={styles.dropClose} onClick={onClose}>✕</button>
      </div>

      <div
        className={`${styles.imgDropZone} ${draggingImg ? styles.imgDropZoneActive : ''}`}
        onDragOver={e => { e.preventDefault(); setDraggingImg(true); }}
        onDragLeave={() => setDraggingImg(false)}
        onDrop={handleDrop}
        onClick={() => fileRef.current?.click()}
      >
        {imgPreview
          ? <img src={imgPreview} className={styles.imgPreview} alt="Preview" />
          : (
            <div className={styles.imgDropPlaceholder}>
              <span className={styles.imgDropIcon}>🗺</span>
              <span className={styles.imgDropText}>Arrastrá o hacé clic para cargar imagen</span>
              <span className={styles.imgDropSub}>Opcional — podés agregar después</span>
            </div>
          )
        }
        <input ref={fileRef} type="file" accept="image/*"
          className={styles.fileHidden}
          onChange={e => handleFile(e.target.files?.[0])}
        />
      </div>

      {imgPreview && (
        <button className={styles.removeImgBtn}
          onClick={() => { setImgFile(null); setImgPreview(null); }}>
          Quitar imagen
        </button>
      )}

      <div className={styles.createForm}>
        <div className={styles.editField}>
          <label className={styles.editLabel}>Nombre del mapa</label>
          <input
            className={`${styles.editInput} ${error ? styles.inputError : ''}`}
            value={form.name}
            onChange={e => { setForm(f => ({ ...f, name: e.target.value })); setError(''); }}
            placeholder="Entrada de Moria…"
            autoFocus
          />
          {error && <span className={styles.errorText}>{error}</span>}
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

        <label className={styles.checkLabel}>
          <input type="checkbox" checked={activateAfter}
            onChange={e => setActivate(e.target.checked)} />
          Activar para todos al crear
        </label>

        <div className={styles.editActions}>
          <button className={styles.cancelBtn} onClick={onBack}>Cancelar</button>
          <button className={styles.saveBtn} onClick={handleSubmit} disabled={loading}>
            {loading ? 'Creando…' : 'Crear Mapa'}
          </button>
        </div>
      </div>
    </div>
  );
}
