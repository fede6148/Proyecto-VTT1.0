// ── src/components/table/map-manager/WallToolPopover.jsx ──────
import { useState, useEffect } from 'react';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';
import { useWallHistory } from './useWallHistory';

const WALL_TOOLS = [
  { id: 'draw',   icon: '✏️', label: 'Dibujar pared',   desc: 'Clic + arrastre para dibujar. Snap a grilla. Clic derecho en un extremo para editar o mover con pivote.' },
  { id: 'edit',   icon: '↔️', label: 'Editar / mover',  desc: 'Arrastrá un extremo para redimensionar (pivote en el otro). Las aperturas mantienen su posición relativa.' },
  { id: 'select', icon: '⬜', label: 'Selección',       desc: 'Arrastrá para seleccionar un área. Click mantenido mueve el conjunto. Las aperturas se mueven con la pared.' },
  { id: 'delete', icon: '🗑️', label: 'Eliminar',        desc: 'Arrastrá un área para borrar todas las paredes y aperturas dentro.' },
];

const OPENING_TOOLS = [
  { id: 'door',   icon: '🚪', label: 'Puerta',    desc: 'Clic en punto inicial sobre una pared, luego en el punto final. Los jugadores pueden abrirla/cerrarla.' },
  { id: 'window', icon: '🪟', label: 'Ventana',   desc: 'Clic en punto inicial sobre una pared, luego en el punto final. Permite ver pero no pasar.' },
  { id: 'select', icon: '⬜', label: 'Selección', desc: 'Arrastrá para seleccionar aperturas. Click mantenido las mueve.' },
  { id: 'delete', icon: '🗑️', label: 'Eliminar',  desc: 'Arrastrá un área para borrar solo aperturas dentro.' },
];

export function WallToolPopover({ campaignId, onClose, style }) {
  const { setActiveTool } = useUiStore();
  const { activeMap, setActiveMap } = useMapStore();
  const { saveSnapshot, undo, canUndo, save } = useWallHistory(campaignId);

  const [section,     setSection]     = useState('walls');
  const [wallTool,    setWallTool]    = useState(null);
  const [openingTool, setOpeningTool] = useState(null);

// eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    return () => {
      setActiveTool('select');
      useUiStore.getState().setWallSubTool(null);
    };
  }, []);

  const selectWallTool = (id) => {
    const next = wallTool === id ? null : id;
    setWallTool(next);
    setOpeningTool(null);
    const canvasTool = { draw: 'wall', edit: 'wall:edit', select: 'wall:select', delete: 'wall:delete' }[next] ?? 'select';
    setActiveTool(canvasTool);
    useUiStore.getState().setWallSubTool(next);
  };

  const selectOpeningTool = (id) => {
    const next = openingTool === id ? null : id;
    setOpeningTool(next);
    setWallTool(null);
    const canvasTool = { door: 'opening:door', window: 'opening:window', select: 'opening:select', delete: 'opening:delete' }[next] ?? 'select';
    setActiveTool(canvasTool);
    useUiStore.getState().setWallSubTool(next ? `opening:${next}` : null);
  };

  useEffect(() => {
    const handler = (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.key === 'z' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); undo(); }
      if (e.key === 's' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [undo, save]);

  const walls    = activeMap?.walls    ?? [];
  const openings = activeMap?.openings ?? [];

  const handleToggleLock = (opening) => {
    saveSnapshot();
    const newOpenings = openings.map(o =>
      o.id === opening.id ? { ...o, locked: !o.locked } : o
    );
    setActiveMap({ ...activeMap, openings: newOpenings });
    import('@/socket/emitters').then(({ emitOpeningUpdate }) => {
      emitOpeningUpdate(campaignId, { id: opening.id, locked: !opening.locked });
    });
  };

  return (
    <div className="vtt-pop" style={style}>
      <div className="vtt-pop__header">
        <span className="vtt-pop__title">🧱 Paredes y Aperturas</span>
        <button className="vtt-pop__close" onClick={onClose}>✕</button>
      </div>

      <div className="vtt-pop__tabs">
        <button className={`vtt-pop__tab ${section === 'walls' ? 'vtt-pop__tab--active' : ''}`}
          onClick={() => { setSection('walls'); setOpeningTool(null); }}>Paredes</button>
        <button className={`vtt-pop__tab ${section === 'openings' ? 'vtt-pop__tab--active' : ''}`}
          onClick={() => { setSection('openings'); setWallTool(null); }}>Aperturas</button>
      </div>

      {section === 'walls' && (
        <div className="vtt-pop__section">
          <div className="vtt-pop__tool-grid">
            {WALL_TOOLS.map(t => (
              <button key={t.id}
                className={`vtt-pop__tool ${wallTool === t.id ? 'vtt-pop__tool--active' : ''}`}
                onClick={() => selectWallTool(t.id)} title={t.desc}>
                <span className="vtt-pop__tool-icon">{t.icon}</span>
                <span className="vtt-pop__tool-label">{t.label}</span>
              </button>
            ))}
          </div>
          {wallTool && <p className="vtt-pop__hint">{WALL_TOOLS.find(t => t.id === wallTool)?.desc}</p>}
          <div className="vtt-pop__hint">
            {walls.length} {walls.length === 1 ? 'pared' : 'paredes'} · {openings.length} {openings.length === 1 ? 'apertura' : 'aperturas'}
          </div>
        </div>
      )}

      {section === 'openings' && (
        <div className="vtt-pop__section">
          <div className="vtt-pop__tool-grid">
            {OPENING_TOOLS.map(t => (
              <button key={t.id}
                className={`vtt-pop__tool ${openingTool === t.id ? 'vtt-pop__tool--active' : ''}`}
                onClick={() => selectOpeningTool(t.id)} title={t.desc}>
                <span className="vtt-pop__tool-icon">{t.icon}</span>
                <span className="vtt-pop__tool-label">{t.label}</span>
              </button>
            ))}
          </div>
          {openingTool && <p className="vtt-pop__hint">{OPENING_TOOLS.find(t => t.id === openingTool)?.desc}</p>}

          {openings.length > 0 && (
            <div className="vtt-pop__list">
              <span className="vtt-pop__label">Aperturas en el mapa</span>
              {openings.map(o => (
                <div key={o.id} className="vtt-pop__item">
                  <span className="vtt-pop__tool-icon">{o.type === 'door' ? '🚪' : '🪟'}</span>
                  <span className="vtt-pop__hint">{o.type === 'door' ? (o.open ? 'Abierta' : 'Cerrada') : 'Ventana'}</span>
                  <button
                    className={`vtt-pop__subtab ${o.locked ? 'vtt-pop__subtab--active' : ''}`}
                    onClick={() => handleToggleLock(o)}
                    title={o.locked ? 'Desbloquear para jugadores' : 'Bloquear para jugadores'}>
                    {o.locked ? '🔒' : '🔓'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="vtt-pop__actions">
        <button className="vtt-pop__btn" onClick={undo} disabled={!canUndo} title="Ctrl+Z">↩ Deshacer</button>
        <button className="vtt-pop__btn vtt-pop__btn--primary" onClick={save} title="Ctrl+S">💾 Guardar</button>
      </div>
    </div>
  );
}
