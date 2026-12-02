// ── src/components/table/Assets2DPopover.jsx ──────────────────
import { useState, useEffect, useRef, useCallback } from 'react';
import { assetApi }    from '@/api/asset.api';
import { mapApi }      from '@/api/map.api';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';
import styles          from './Assets2DPopover.module.css';

const TABS = [
  { id: '',       label: 'Todos'  },
  { id: 'token',  label: 'Tokens' },
  { id: 'map',    label: 'Mapas'  },
  { id: 'audio',  label: 'Audio'  },
  { id: 'other',  label: 'Otros'  },
];

const TYPE_ICONS = {
  token: '🧙',
  map:   '🗺',
  audio: '🎵',
  other: '📎',
};

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

// ─────────────────────────────────────────────────────────────
export function Assets2DPopover({ campaignId, onClose, style }) {
  const { addToast }  = useUiStore();
  const activeMap     = useMapStore(s => s.activeMap);
  const setActiveMap  = useMapStore(s => s.setActiveMap);
  const tokens        = useMapStore(s => s.tokens);
  const updateToken   = useMapStore(s => s.updateToken);
  const isGM          = useUiStore(s => s.isGM);

  const [assets,      setAssets]      = useState([]);
  const [tab,         setTab]         = useState('');
  const [loading,     setLoading]     = useState(false);
  const [uploading,   setUploading]   = useState(false);
  const [progress,    setProgress]    = useState(0);
  const [dragging,    setDragging]    = useState(false);
  const [copied,      setCopied]      = useState(null);
  const [assigningMap,   setAssigningMap]   = useState(null);
  const [assigningToken, setAssigningToken] = useState(null);
  const [tokenSelector,  setTokenSelector]  = useState(null); // asset pendiente

  const inputRef = useRef();

  // ── Cargar assets ──────────────────────────────────────────
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await assetApi.list(campaignId, tab || undefined);
      setAssets(data.assets ?? []);
    } catch (err) {
      console.error('[Assets2D] Error al cargar:', err);
    } finally {
      setLoading(false);
    }
  }, [campaignId, tab]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

  // ── Upload ─────────────────────────────────────────────────
  const uploadFile = async (file) => {
    if (!file) return;
    let type = 'other';
    if (IMAGE_TYPES.includes(file.type)) {
      type = /map|bg|background|fondo/i.test(file.name) ? 'map' : 'token';
    } else if (file.type.startsWith('audio/')) {
      type = 'audio';
    }
    if (tab) type = tab;

    setUploading(true);
    setProgress(0);
    try {
      await assetApi.upload(campaignId, file, type, setProgress);
      await load();
    } catch (err) {
      console.error('[Assets2D] Error al subir:', err);
      addToast('Error al subir el archivo', 'error');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  const handleFileInput = (e) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = '';
  };

  // ── Drag & drop ────────────────────────────────────────────
  const handleDragOver  = (e) => { e.preventDefault(); setDragging(true); };
  const handleDragLeave = ()  => setDragging(false);
  const handleDrop      = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  };

  // ── Eliminar ───────────────────────────────────────────────
  const handleDelete = async (assetId) => {
    if (!window.confirm('¿Eliminar este asset?')) return;
    try {
      await assetApi.remove(campaignId, assetId);
      setAssets(prev => prev.filter(a => a._id !== assetId));
    } catch (err) {
      console.error('[Assets2D] Error al eliminar:', err);
      addToast('Error al eliminar', 'error');
    }
  };

  // ── Copiar URL ─────────────────────────────────────────────
  const handleCopy = (asset) => {
    navigator.clipboard.writeText(asset.url).then(() => {
      setCopied(asset._id);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  // ── Asignar como fondo del mapa activo ────────────────────
  const handleAssignMap = async (asset) => {
    if (!activeMap) { addToast('No hay ningún mapa activo', 'error'); return; }
    setAssigningMap(asset._id);
    try {
      await mapApi.update(campaignId, activeMap._id, { imageUrl: asset.url });
      setActiveMap({ ...activeMap, imageUrl: asset.url });
      addToast(`Imagen asignada a "${activeMap.name}"`, 'success');
    } catch (err) {
      console.error('[Assets2D] Error al asignar imagen de mapa:', err);
      addToast('Error al asignar la imagen', 'error');
    } finally {
      setAssigningMap(null);
    }
  };

  // ── Asignar imagen a token ─────────────────────────────────
  const handleAssignToken = (asset) => setTokenSelector(asset);

  const handleConfirmTokenAssign = async (tokenId) => {
    if (!tokenSelector) return;
    const asset = tokenSelector;
    setTokenSelector(null);

    if (tokenId === '__gm__' || tokenId === '__player__') {
      addToast('Los defaults se usan al crear un nuevo token', 'info');
      return;
    }

    setAssigningToken(asset._id);
    try {
      const { emitTokenUpdate } = await import('@/socket/emitters');
      emitTokenUpdate(campaignId, tokenId, { imageUrl: asset.url });
      const existing = tokens[tokenId];
      if (existing) updateToken({ ...existing, imageUrl: asset.url });
      addToast('Imagen de token actualizada', 'success');
    } catch (err) {
      console.error('[Assets2D] Error al asignar imagen de token:', err);
      addToast('Error al asignar la imagen al token', 'error');
    } finally {
      setAssigningToken(null);
    }
  };

  const tokenList = Object.values(tokens);

  // ── Render ─────────────────────────────────────────────────
  return (
    <div className={styles.popover} style={style}>
      {/* Header */}
      <div className={styles.header}>
        <span className={styles.headerTitle}>📦 Assets 2D</span>
        <button className={styles.closeBtn} onClick={onClose} title="Cerrar">✕</button>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        {TABS.map(t => (
          <button
            key={t.id}
            className={`${styles.tab} ${tab === t.id ? styles.tabActive : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Upload zone */}
      <div
        className={`${styles.uploadZone} ${dragging ? styles.uploadZoneDragging : ''}`}
        onClick={() => !uploading && inputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          type="file"
          className={styles.uploadInput}
          accept="image/*,audio/*"
          onChange={handleFileInput}
        />
        {uploading
          ? <span>Subiendo… {progress}%</span>
          : <><span>📂 Clic o arrastrá para subir</span><p>PNG · JPG · WEBP · MP3</p></>
        }
      </div>

      {uploading && (
        <div className={styles.progressBar}>
          <div className={styles.progressFill} style={{ width: `${progress}%` }} />
        </div>
      )}

      {/* Indicador mapa activo */}
      {activeMap && (
        <div className={styles.activeMapBadge}>
          <span>🗺</span>
          <span>Mapa activo: <strong>{activeMap.name}</strong></span>
        </div>
      )}

      {/* Grid de assets */}
      <div className={styles.grid}>
        {loading && <p className={styles.empty}>Cargando…</p>}
        {!loading && assets.length === 0 && (
          <p className={styles.empty}>Sin assets todavía.</p>
        )}
        {!loading && assets.map(asset => (
          <AssetCard
            key={asset._id}
            asset={asset}
            isGM={isGM}
            copied={copied === asset._id}
            assigningMap={assigningMap === asset._id}
            assigningToken={assigningToken === asset._id}
            hasActiveMap={!!activeMap}
            onCopy={() => handleCopy(asset)}
            onDelete={() => handleDelete(asset._id)}
            onAssignMap={() => handleAssignMap(asset)}
            onAssignToken={() => handleAssignToken(asset)}
          />
        ))}
      </div>

      {/* Selector de token inline */}
      {tokenSelector && (
        <TokenSelectorPanel
          asset={tokenSelector}
          tokens={tokenList}
          onSelect={handleConfirmTokenAssign}
          onClose={() => setTokenSelector(null)}
        />
      )}
    </div>
  );
}

// ── Card individual ───────────────────────────────────────────
function AssetCard({
  asset, isGM, copied,
  assigningMap, assigningToken, hasActiveMap,
  onCopy, onDelete, onAssignMap, onAssignToken,
}) {
  const isImage      = IMAGE_TYPES.includes(asset.mimeType) ||
    /\.(png|jpe?g|webp|gif)$/i.test(asset.url);
  const isMapAsset   = asset.type === 'map';
  const isTokenAsset = asset.type === 'token';

  return (
    <div className={styles.card}>
      {isImage
        ? <img src={asset.url} alt={asset.originalName} className={styles.thumb} loading="lazy" />
        : <div className={styles.thumbPlaceholder}>{TYPE_ICONS[asset.type] ?? '📎'}</div>
      }
      <div className={styles.cardName} title={asset.originalName}>
        {asset.originalName}
      </div>

      <div className={styles.cardActions}>
        <button className={styles.actionBtn} onClick={onCopy} title="Copiar URL">
          {copied ? '✓' : '📋'}
        </button>

        {isGM && isImage && (isMapAsset || !isTokenAsset) && (
          <button
            className={`${styles.actionBtn} ${styles.actionBtnAssign}`}
            onClick={onAssignMap}
            disabled={assigningMap || !hasActiveMap}
            title={hasActiveMap ? 'Usar como fondo del mapa activo' : 'No hay mapa activo'}
          >
            {assigningMap ? '…' : '🗺'}
          </button>
        )}

        {isGM && isImage && (
          <button
            className={`${styles.actionBtn} ${styles.actionBtnAssign}`}
            onClick={onAssignToken}
            disabled={assigningToken}
            title="Asignar imagen a un token"
          >
            {assigningToken ? '…' : '🧙'}
          </button>
        )}

        <button
          className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
          onClick={onDelete}
          title="Eliminar"
        >
          🗑
        </button>
      </div>

      {copied && <div className={styles.copied}>✓ Copiado</div>}
    </div>
  );
}

// ── Panel selector de token (inline dentro del popover) ───────
const DEFAULT_TOKEN_OPTIONS = [
  { _id: '__gm__',     name: 'Avatar GM'     },
  { _id: '__player__', name: 'Avatar Jugador' },
];

function TokenSelectorPanel({ asset, tokens, onSelect, onClose }) {
  return (
    <div className={styles.tokenSelector}>
      <div className={styles.tokenSelectorHeader}>
        <span>🧙 Asignar imagen a token</span>
        <button className={styles.closeBtn} onClick={onClose}>✕</button>
      </div>

      <div className={styles.tokenSelectorPreview}>
        <img src={asset.url} alt={asset.originalName} className={styles.tokenSelectorThumb} />
        <span>{asset.originalName}</span>
      </div>

      <div className={styles.tokenSelectorList}>
        {tokens.length > 0 && (
          <>
            <div className={styles.tokenSelectorSection}>Tokens en el mapa</div>
            {tokens.map(token => (
              <button
                key={token._id}
                className={styles.tokenSelectorItem}
                onClick={() => onSelect(token._id)}
              >
                {token.imageUrl
                  ? <img src={token.imageUrl} alt={token.name} className={styles.tokenSelectorItemThumb} />
                  : <span className={styles.tokenSelectorItemPlaceholder}>🧙</span>
                }
                <span>{token.name}</span>
              </button>
            ))}
          </>
        )}

        <div className={styles.tokenSelectorSection}>Defaults</div>
        {DEFAULT_TOKEN_OPTIONS.map(opt => (
          <button
            key={opt._id}
            className={styles.tokenSelectorItem}
            onClick={() => onSelect(opt._id)}
          >
            <span className={styles.tokenSelectorItemPlaceholder}>
              {opt._id === '__gm__' ? '👑' : '🧑'}
            </span>
            <span>{opt.name}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
