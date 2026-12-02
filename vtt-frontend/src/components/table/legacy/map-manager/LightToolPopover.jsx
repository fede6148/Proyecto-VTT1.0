// ── src/components/table/map-manager/LightToolPopover.jsx ─────
import { useState, useEffect } from 'react';
import { useMapStore } from '@/store/map.store';
import { useUiStore }  from '@/store/ui.store';
import { defaultLight, LIGHT_PRESETS } from '@/canvas/light.engine';

const LIGHT_PRESETS_KEYS = ['antorcha', 'vela', 'luna', 'magia', 'lava', 'sol'];
const PRESET_LABELS      = { antorcha: '🔥', vela: '🕯', luna: '🌙', magia: '✨', lava: '🌋', sol: '☀️' };

const TOOLS_DEF = [
  { id: 'place',  icon: '💡', label: 'Colocar',     desc: 'Click en el mapa para colocar una nueva luz puntual.' },
  { id: 'select', icon: '↖',  label: 'Seleccionar', desc: 'Click en una luz para seleccionarla y editar sus propiedades.' },
  { id: 'delete', icon: '🗑️', label: 'Eliminar',    desc: 'Click en una luz para eliminarla del mapa.' },
];

export function LightToolPopover({ campaignId, onClose, style }) {
  const { setActiveTool, addToast } = useUiStore();
  const { activeMap, setActiveMap } = useMapStore();

  const [tab,        setTab]        = useState('tools');
  const [lightTool,  setLightTool]  = useState('place');
  const [selectedId, setSelectedId] = useState(null);

  const lights   = activeMap?.lights   ?? [];
  const settings = activeMap?.settings ?? {};

  useEffect(() => {
    useUiStore.getState().setSelectedLightId(selectedId);
  }, [selectedId]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    setActiveTool('light:place');
    return () => {
      setActiveTool('select');
      useUiStore.getState().setSelectedLightId(null);
    };
  }, []);

  const selectTool = (id) => {
    setLightTool(id);
    setActiveTool({ place: 'light:place', select: 'light:select', delete: 'light:delete' }[id] ?? 'select');
  };

  const handleSelectLight = (id) => {
    setSelectedId(prev => prev === id ? null : id);
    setTab('props');
  };

  const updateLight = (changes) => {
    if (!selectedId || !activeMap) return;
    const newLights = lights.map(l => l.id === selectedId ? { ...l, ...changes } : l);
    setActiveMap({ ...activeMap, lights: newLights });
    import('@/socket/emitters').then(({ emitLightUpdate }) => emitLightUpdate(campaignId, selectedId, changes));
  };

  const applyPreset = (key) => { const p = LIGHT_PRESETS[key]; if (p) updateLight(p); };

  const handleAddLight = () => {
    if (!activeMap) return;
    const map = useMapStore.getState().activeMap;
    const cx  = (map.cols * (map.cellSize ?? 64)) / 2;
    const cy  = (map.rows * (map.cellSize ?? 64)) / 2;
    const luz = defaultLight(cx, cy, 'point');
    const newLights = [...lights, luz];
    setActiveMap({ ...activeMap, lights: newLights });
    import('@/socket/emitters').then(({ emitLightAdd }) => emitLightAdd(campaignId, luz));
    setSelectedId(luz.id);
    setTab('props');
    addToast('Luz agregada al centro del mapa', 'info');
  };

  const handleDeleteSelected = () => {
    if (!selectedId || !activeMap) return;
    const newLights = lights.filter(l => l.id !== selectedId);
    setActiveMap({ ...activeMap, lights: newLights });
    import('@/socket/emitters').then(({ emitLightDelete }) => emitLightDelete(campaignId, selectedId));
    setSelectedId(null);
    setTab('tools');
    addToast('Luz eliminada', 'info');
  };

  const updateSettings = (changes) => {
    if (!activeMap) return;
    const newSettings = { ...settings, ...changes };
    setActiveMap({ ...activeMap, settings: newSettings });
    import('@/socket/emitters').then(({ emitMapSettingsUpdate }) => emitMapSettingsUpdate(campaignId, newSettings));
  };

  const selectedLight = lights.find(l => l.id === selectedId) ?? null;

  return (
    <div className="vtt-pop" style={{ minWidth: 230, ...style }}>
      <div className="vtt-pop__header">
        <span className="vtt-pop__title">💡 Luces</span>
        <button className="vtt-pop__close" onClick={onClose}>✕</button>
      </div>

      <div className="vtt-pop__tabs">
        {[{ id: 'tools', label: 'Herramientas' }, { id: 'props', label: 'Propiedades' }, { id: 'scene', label: 'Escena' }].map(t => (
          <button key={t.id} className={`vtt-pop__tab ${tab === t.id ? 'vtt-pop__tab--active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {/* ── Tab: Herramientas ── */}
      {tab === 'tools' && (
        <div className="vtt-pop__section">
          <div className="vtt-pop__tool-grid">
            {TOOLS_DEF.map(t => (
              <button key={t.id}
                className={`vtt-pop__tool ${lightTool === t.id ? 'vtt-pop__tool--active' : ''} ${t.id === 'delete' ? 'vtt-pop__tool--danger' : ''}`}
                onClick={() => selectTool(t.id)} title={t.desc}>
                <span className="vtt-pop__tool-icon">{t.icon}</span>
                <span className="vtt-pop__tool-label">{t.label}</span>
              </button>
            ))}
          </div>
          <p className="vtt-pop__hint">{TOOLS_DEF.find(t => t.id === lightTool)?.desc}</p>

          <div className="vtt-pop__list">
            <div className="vtt-pop__list-header">
              <span className="vtt-pop__hint">{lights.length} {lights.length === 1 ? 'luz' : 'luces'} en escena</span>
              <button className="vtt-pop__list-add" onClick={handleAddLight} title="Agregar luz al centro">＋</button>
            </div>
            {lights.map(l => (
              <div key={l.id} className={`vtt-pop__item ${selectedId === l.id ? 'vtt-pop__item--selected' : ''}`} onClick={() => handleSelectLight(l.id)}>
                <span className="vtt-pop__item-dot" style={{ background: l.color ?? '#ffa040' }} />
                <span className="vtt-pop__item-label">{LIGHT_PRESETS_KEYS.find(k => LIGHT_PRESETS[k].color === l.color) ?? 'Personalizada'}</span>
                <span className="vtt-pop__hint">{l.type}</span>
                {l.gmOnly && <span className="vtt-pop__item-badge">GM</span>}
              </div>
            ))}
            {lights.length === 0 && <p className="vtt-pop__hint" style={{ marginTop: 6 }}>Sin luces. Usá "Colocar" o el botón ＋ para agregar.</p>}
          </div>
        </div>
      )}

      {/* ── Tab: Propiedades ── */}
      {tab === 'props' && (
        <div className="vtt-pop__section">
          {!selectedLight ? (
            <p className="vtt-pop__hint">Seleccioná una luz del mapa o desde la lista para editar sus propiedades.</p>
          ) : (
            <div className="vtt-pop__section">
              {/* Presets */}
              <div className="vtt-pop__section">
                <span className="vtt-pop__label">Preset</span>
                <div className="vtt-pop__tool-grid">
                  {LIGHT_PRESETS_KEYS.map(k => (
                    <button key={k}
                      className={`vtt-pop__tool ${selectedLight.color === LIGHT_PRESETS[k].color ? 'vtt-pop__tool--active vtt-pop__tool--accent' : ''}`}
                      onClick={() => applyPreset(k)} style={{ '--preset-color': LIGHT_PRESETS[k].color }}>
                      {PRESET_LABELS[k]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tipo */}
              <div className="vtt-pop__section">
                <span className="vtt-pop__label">Tipo</span>
                <div className="vtt-pop__subtabs">
                  {[{ id: 'point', label: 'Puntual' }, { id: 'cone', label: 'Cónica' }, { id: 'ambient', label: 'Ambiente' }].map(t => (
                    <button key={t.id} className={`vtt-pop__subtab ${selectedLight.type === t.id ? 'vtt-pop__subtab--active' : ''}`} onClick={() => updateLight({ type: t.id })}>{t.label}</button>
                  ))}
                </div>
              </div>

              {/* Intensidad */}
              <div className="vtt-pop__row">
                <span className="vtt-pop__row-label">Intensidad</span>
                <div className="vtt-pop__row">
                  <input type="range" min="0" max="1" step="0.05" value={selectedLight.intensity ?? 0.85}
                    onChange={e => updateLight({ intensity: parseFloat(e.target.value) })} className="vtt-pop__slider" />
                  <span className="vtt-pop__row-value">{Math.round((selectedLight.intensity ?? 0.85) * 100)}%</span>
                </div>
              </div>

              {/* Radio */}
              {selectedLight.type !== 'ambient' && (
                <div className="vtt-pop__row">
                  <span className="vtt-pop__row-label">Radio</span>
                  <div className="vtt-pop__row">
                    <input type="range" min="10" max="500" step="5" value={selectedLight.radius ?? 60}
                      onChange={e => updateLight({ radius: parseInt(e.target.value) })} className="vtt-pop__slider" />
                    <span className="vtt-pop__row-value">{selectedLight.radius ?? 60}px</span>
                  </div>
                </div>
              )}

              {/* Color */}
              <div className="vtt-pop__row">
                <span className="vtt-pop__row-label">Color</span>
                <div className="vtt-pop__row" style={{ gap: 8 }}>
                  <input type="color" value={selectedLight.color ?? '#ffa040'}
                    onChange={e => updateLight({ color: e.target.value })} className="vtt-pop__color" />
                  <span className="vtt-pop__row-value">{selectedLight.color ?? '#ffa040'}</span>
                </div>
              </div>

              {/* Falloff */}
              <div className="vtt-pop__row">
                <span className="vtt-pop__row-label">Falloff</span>
                <select value={selectedLight.falloff ?? 'quadratic'}
                  onChange={e => updateLight({ falloff: e.target.value })} className="vtt-pop__select">
                  <option value="linear">Lineal</option>
                  <option value="quadratic">Cuadrático</option>
                  <option value="smooth">Suave</option>
                  <option value="flat">Plano</option>
                </select>
              </div>

              {/* Cono */}
              {selectedLight.type === 'cone' && (
                <>
                  <div className="vtt-pop__row">
                    <span className="vtt-pop__row-label">Dirección</span>
                    <div className="vtt-pop__row">
                      <input type="range" min="0" max="360" step="5" value={selectedLight.angle ?? 0}
                        onChange={e => updateLight({ angle: parseInt(e.target.value) })} className="vtt-pop__slider" />
                      <span className="vtt-pop__row-value">{selectedLight.angle ?? 0}°</span>
                    </div>
                  </div>
                  <div className="vtt-pop__row">
                    <span className="vtt-pop__row-label">Apertura</span>
                    <div className="vtt-pop__row">
                      <input type="range" min="10" max="360" step="5" value={selectedLight.spread ?? 60}
                        onChange={e => updateLight({ spread: parseInt(e.target.value) })} className="vtt-pop__slider" />
                      <span className="vtt-pop__row-value">{selectedLight.spread ?? 60}°</span>
                    </div>
                  </div>
                </>
              )}

              {/* Animación */}
              <div className="vtt-pop__section">
                <span className="vtt-pop__label">Animación</span>
                <div className="vtt-pop__subtabs">
                  {[{ id: 'none', label: 'Ninguna' }, { id: 'flicker', label: '🕯 Parpadeo' }, { id: 'pulse', label: '✨ Pulso' }, { id: 'wave', label: '〰 Ola' }].map(t => (
                    <button key={t.id}
                      className={`vtt-pop__subtab ${(selectedLight.animation?.type ?? 'none') === t.id ? 'vtt-pop__subtab--active' : ''}`}
                      onClick={() => updateLight({ animation: { ...selectedLight.animation, type: t.id } })}>{t.label}</button>
                  ))}
                </div>
                {selectedLight.animation?.type !== 'none' && (
                  <>
                    <div className="vtt-pop__row" style={{ marginTop: 6 }}>
                      <span className="vtt-pop__row-label">Velocidad</span>
                      <div className="vtt-pop__row">
                        <input type="range" min="0.1" max="2" step="0.1" value={selectedLight.animation?.speed ?? 0.5}
                          onChange={e => updateLight({ animation: { ...selectedLight.animation, speed: parseFloat(e.target.value) } })} className="vtt-pop__slider" />
                        <span className="vtt-pop__row-value">{selectedLight.animation?.speed ?? 0.5}</span>
                      </div>
                    </div>
                    <div className="vtt-pop__row">
                      <span className="vtt-pop__row-label">Amplitud</span>
                      <div className="vtt-pop__row">
                        <input type="range" min="0.05" max="0.5" step="0.05" value={selectedLight.animation?.amplitude ?? 0.2}
                          onChange={e => updateLight({ animation: { ...selectedLight.animation, amplitude: parseFloat(e.target.value) } })} className="vtt-pop__slider" />
                        <span className="vtt-pop__row-value">{selectedLight.animation?.amplitude ?? 0.2}</span>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Solo GM */}
              <div className="vtt-pop__row" style={{ marginTop: 4 }}>
                <span className="vtt-pop__row-label">Solo GM</span>
                <button className={`vtt-pop__subtab ${selectedLight.gmOnly ? 'vtt-pop__subtab--active' : ''}`}
                  onClick={() => updateLight({ gmOnly: !selectedLight.gmOnly })}>
                  {selectedLight.gmOnly ? '🔒 Oculta' : '👁 Visible'}
                </button>
              </div>

              <button className="vtt-pop__btn vtt-pop__btn--danger vtt-pop__btn--full" onClick={handleDeleteSelected}>🗑 Eliminar esta luz</button>
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Escena ── */}
      {tab === 'scene' && (
        <div className="vtt-pop__section">
          <div className="vtt-pop__section">
            <span className="vtt-pop__label">Oscuridad global</span>
            <div className="vtt-pop__row">
              <span className="vtt-pop__row-label">Nivel</span>
              <div className="vtt-pop__row">
                <input type="range" min="0" max="1" step="0.05" value={settings.darkness ?? 0}
                  onChange={e => updateSettings({ darkness: parseFloat(e.target.value) })} className="vtt-pop__slider" />
                <span className="vtt-pop__row-value">{Math.round((settings.darkness ?? 0) * 100)}%</span>
              </div>
            </div>
            <p className="vtt-pop__hint">0% = completamente iluminado. 100% = oscuridad total, solo las luces iluminan.</p>
          </div>

          <div className="vtt-pop__section">
            <span className="vtt-pop__label">Luz de ambiente</span>
            <div className="vtt-pop__row">
              <span className="vtt-pop__row-label">Color</span>
              <div className="vtt-pop__row" style={{ gap: 8 }}>
                <input type="color" value={settings.ambientColor ?? '#000000'}
                  onChange={e => updateSettings({ ambientColor: e.target.value })} className="vtt-pop__color" />
                <span className="vtt-pop__row-value">{settings.ambientColor ?? '#000000'}</span>
              </div>
            </div>
            <div className="vtt-pop__row">
              <span className="vtt-pop__row-label">Intensidad</span>
              <div className="vtt-pop__row">
                <input type="range" min="0" max="1" step="0.05" value={settings.ambientIntensity ?? 0}
                  onChange={e => updateSettings({ ambientIntensity: parseFloat(e.target.value) })} className="vtt-pop__slider" />
                <span className="vtt-pop__row-value">{Math.round((settings.ambientIntensity ?? 0) * 100)}%</span>
              </div>
            </div>
          </div>

          <div className="vtt-pop__section">
            <span className="vtt-pop__label">Grilla</span>
            <div className="vtt-pop__row">
              <span className="vtt-pop__row-label">Color</span>
              <div className="vtt-pop__row" style={{ gap: 8 }}>
                <input type="color" value={(settings.gridColor ?? '#ffffff33').slice(0, 7)}
                  onChange={e => updateSettings({ gridColor: e.target.value + '33' })} className="vtt-pop__color" />
              </div>
            </div>
            <div className="vtt-pop__row">
              <span className="vtt-pop__row-label">Visible</span>
              <button className={`vtt-pop__subtab ${settings.gridEnabled !== false ? 'vtt-pop__subtab--active' : ''}`}
                onClick={() => updateSettings({ gridEnabled: settings.gridEnabled === false })}>
                {settings.gridEnabled !== false ? '✓ Sí' : '✗ No'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
