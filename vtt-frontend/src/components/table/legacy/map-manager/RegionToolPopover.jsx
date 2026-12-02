// ── src/components/table/map-manager/RegionToolPopover.jsx ────
import { useState, useEffect } from 'react';
import { useUiStore }    from '@/store/ui.store';
import { useRegionStore } from '@/store/region.store';
import { emitRegionUpdate, emitRegionDelete } from '@/socket/emitters';

const TOOLS = [
  { id: 'rect',    icon: '▭', label: 'Rectángulo',  desc: 'Arrastrá para dibujar una región rectangular.' },
  { id: 'polygon', icon: '⬠', label: 'Polígono',    desc: 'Clic para agregar vértices. Doble clic para cerrar.' },
  { id: 'select',  icon: '↖', label: 'Seleccionar', desc: 'Clic en una región para seleccionarla.' },
  { id: 'delete',  icon: '🗑', label: 'Eliminar',    desc: 'Clic en una región para eliminarla.' },
];

const EVENT_LABELS  = { enter: '→ Entrar', exit: '← Salir', while_inside: '⟳ Mientras dentro' };
const POLICY_LABELS = { always: 'Siempre', once_per_campaign: '1× campaña', once_per_player: '1× jugador', once_per_token: '1× token', on_cooldown: 'Cooldown' };
const ACTION_TYPES  = [
  { type: 'show_note',    label: '💬 Mostrar nota' },
  { type: 'chat_message', label: '📢 Chat mensaje' },
  { type: 'reveal_fog',   label: '👁 Revelar niebla' },
  { type: 'hide_fog',     label: '🌑 Ocultar niebla' },
  { type: 'change_light', label: '💡 Cambiar luz' },
  { type: 'tp_token',     label: '⚡ Teleportar token' },
  { type: 'set_var',      label: '📦 Variable' },
  { type: 'open_door',    label: '🚪 Abrir puerta' },
  { type: 'close_door',   label: '🚫 Cerrar puerta' },
  { type: 'encounter_activate', label: '▶ Activar encuentro' },
  { type: 'encounter_hide',     label: '🙈 Ocultar encuentro' },
];

export function RegionToolPopover({ campaignId, onClose, style }) {
  const { setActiveTool, addToast } = useUiStore();
  const { regions, selectedRegionId, setSelectedRegionId, updateRegion, removeRegion } = useRegionStore();

  const [tab,               setTab]               = useState('tools');
  const [regionTool,        setRegionTool]         = useState('rect');
  const [editTab,           setEditTab]            = useState('general');
  const [editingTriggerIdx, setEditingTriggerIdx]  = useState(null);

  const selectedRegion = regions.find(r => (r._id ?? r.id) === selectedRegionId) ?? null;

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    setActiveTool('region:rect');
    return () => { setActiveTool('select'); setSelectedRegionId(null); };
  }, []);

  const selectTool = (id) => { setRegionTool(id); setActiveTool(`region:${id}`); };

  const updateField = (field, value) => {
    if (!selectedRegion) return;
    const id = selectedRegion._id ?? selectedRegion.id;
    updateRegion({ ...selectedRegion, [field]: value });
    emitRegionUpdate(campaignId, id, { [field]: value });
  };

  const handleDelete = () => {
    if (!selectedRegion) return;
    const id = selectedRegion._id ?? selectedRegion.id;
    removeRegion(id);
    emitRegionDelete(campaignId, id);
    setSelectedRegionId(null);
    setTab('tools');
    addToast('Región eliminada', 'info');
  };

  const addTrigger = (event) => {
    if (!selectedRegion) return;
    // eslint-disable-next-line react-hooks/purity
    const trigger = { id: `trig_${Date.now()}`, enabled: true, event, condition: { type: 'always' }, actions: [], executionPolicy: 'always', cooldown: null };
    updateField('triggers', [...(selectedRegion.triggers ?? []), trigger]);
    setEditingTriggerIdx((selectedRegion.triggers ?? []).length);
  };

  const deleteTrigger = (idx) => {
    if (!selectedRegion) return;
    updateField('triggers', (selectedRegion.triggers ?? []).filter((_, i) => i !== idx));
    if (editingTriggerIdx === idx) setEditingTriggerIdx(null);
  };

  const updateTriggerField = (idx, field, value) => {
    if (!selectedRegion) return;
    updateField('triggers', (selectedRegion.triggers ?? []).map((t, i) => i === idx ? { ...t, [field]: value } : t));
  };

  const addAction = (trigIdx, type) => {
    if (!selectedRegion) return;
    updateField('triggers', (selectedRegion.triggers ?? []).map((t, i) => {
      if (i !== trigIdx) return t;
      return { ...t, actions: [...(t.actions ?? []), { id: `act_${Date.now()}`, type, priority: t.actions?.length ?? 0 }] };
    }));
  };

  const deleteAction = (trigIdx, actIdx) => {
    if (!selectedRegion) return;
    updateField('triggers', (selectedRegion.triggers ?? []).map((t, i) =>
      i === trigIdx ? { ...t, actions: t.actions.filter((_, ai) => ai !== actIdx) } : t
    ));
  };

  return (
    <div className="vtt-pop" style={style}>
      <div className="vtt-pop__header">
        <span className="vtt-pop__title">🗺 Regiones</span>
        <button className="vtt-pop__close" onClick={onClose}>✕</button>
      </div>

      <div className="vtt-pop__tabs">
        {[{ id: 'tools', label: 'Herramientas' }, { id: 'regions', label: `Regiones (${regions.length})` }, { id: 'edit', label: 'Editar' }].map(t => (
          <button key={t.id} className={`vtt-pop__tab ${tab === t.id ? 'vtt-pop__tab--active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {/* ── Tab: Herramientas ── */}
      {tab === 'tools' && (
        <div className="vtt-pop__section">
          <div className="vtt-pop__tool-grid vtt-pop__tool-grid--2col">
            {TOOLS.map(t => (
              <button key={t.id}
                className={`vtt-pop__tool ${regionTool === t.id ? 'vtt-pop__tool--active' : ''} ${t.id === 'delete' ? 'vtt-pop__tool--danger' : ''}`}
                onClick={() => selectTool(t.id)} title={t.desc}>
                <span className="vtt-pop__tool-icon">{t.icon}</span>
                <span className="vtt-pop__tool-label">{t.label}</span>
              </button>
            ))}
          </div>
          <p className="vtt-pop__hint">{TOOLS.find(t => t.id === regionTool)?.desc}</p>
        </div>
      )}

      {/* ── Tab: Lista ── */}
      {tab === 'regions' && (
        <div className="vtt-pop__section">
          <div className="vtt-pop__list-header">
            <span className="vtt-pop__hint">{regions.length} región(es)</span>
          </div>
          {regions.length === 0 ? (
            <p className="vtt-pop__empty">Sin regiones. Usá las herramientas para dibujar.</p>
          ) : (
            <div className="vtt-pop__list">
              {regions.map(r => {
                const rid = r._id ?? r.id;
                return (
                  <div key={rid}
                    className={`vtt-pop__item ${selectedRegionId === rid ? 'vtt-pop__item--selected' : ''}`}
                    onClick={() => { setSelectedRegionId(rid); setTab('edit'); }}>
                    <span className="vtt-pop__item-dot" style={{ background: r.color ?? '#7c3aed' }} />
                    <span className="vtt-pop__item-label">{r.name}</span>
                    <span className="vtt-pop__hint" style={{ fontSize: '0.68rem' }}>{r.triggers?.length ?? 0}t</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Tab: Editar ── */}
      {tab === 'edit' && (
        <div className="vtt-pop__section vtt-pop__section--last">
          {!selectedRegion ? (
            <p className="vtt-pop__empty">Seleccioná una región para editarla.</p>
          ) : (
            <>
              <div className="vtt-pop__subtabs" style={{ marginBottom: 8 }}>
                {[['general', 'General'], ['triggers', 'Triggers']].map(([id, label]) => (
                  <button key={id} className={`vtt-pop__subtab ${editTab === id ? 'vtt-pop__subtab--active' : ''}`} onClick={() => setEditTab(id)}>{label}</button>
                ))}
              </div>

              {editTab === 'general' && (
                <>
                  <div className="vtt-pop__row" style={{ marginBottom: 6 }}>
                    <span className="vtt-pop__row-label">Nombre</span>
                    <input value={selectedRegion.name ?? ''} onChange={e => updateField('name', e.target.value)}
                      style={{ flex: 1, padding: '3px 6px', borderRadius: 5, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.05)', color: '#e8e8f0', fontSize: '0.78rem' }} />
                  </div>
                  <div className="vtt-pop__row" style={{ marginBottom: 6 }}>
                    <span className="vtt-pop__row-label">Color</span>
                    <input type="color" value={selectedRegion.color ?? '#7c3aed'} onChange={e => updateField('color', e.target.value)} className="vtt-pop__color" />
                    <span className="vtt-pop__row-value">{selectedRegion.color ?? '#7c3aed'}</span>
                  </div>
                  <div className="vtt-pop__row" style={{ marginBottom: 6 }}>
                    <span className="vtt-pop__row-label">Opacidad</span>
                    <input type="range" min="0" max="1" step="0.05" value={selectedRegion.opacity ?? 0.25}
                      onChange={e => updateField('opacity', parseFloat(e.target.value))} className="vtt-pop__slider" />
                    <span className="vtt-pop__row-value">{Math.round((selectedRegion.opacity ?? 0.25) * 100)}%</span>
                  </div>
                  <div className="vtt-pop__subtabs" style={{ marginBottom: 6 }}>
                    <button className={`vtt-pop__subtab ${selectedRegion.visible !== false ? 'vtt-pop__subtab--active' : ''}`}
                      onClick={() => updateField('visible', !(selectedRegion.visible !== false))}>
                      {selectedRegion.visible !== false ? '👁 Visible' : '🚫 Oculta'}
                    </button>
                    <button className={`vtt-pop__subtab ${selectedRegion.gmOnly ? 'vtt-pop__subtab--active' : ''}`}
                      onClick={() => updateField('gmOnly', !selectedRegion.gmOnly)}>
                      {selectedRegion.gmOnly ? '🔒 Solo GM' : '👥 Todos'}
                    </button>
                  </div>
                  <button className="vtt-pop__btn vtt-pop__btn--danger vtt-pop__btn--full" onClick={handleDelete} style={{ marginTop: 8 }}>🗑 Eliminar región</button>
                </>
              )}

              {editTab === 'triggers' && (
                <>
                  <div style={{ display: 'flex', gap: 4, marginBottom: 8 }}>
                    {['enter', 'exit', 'while_inside'].map(ev => (
                      <button key={ev} className="vtt-pop__btn" style={{ fontSize: '0.68rem', padding: '3px 6px' }}
                        onClick={() => addTrigger(ev)} title={`Agregar trigger: ${EVENT_LABELS[ev]}`}>+ {EVENT_LABELS[ev]}</button>
                    ))}
                  </div>

                  {(selectedRegion.triggers ?? []).length === 0 ? (
                    <p className="vtt-pop__empty">Sin triggers. Agregá uno arriba.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {(selectedRegion.triggers ?? []).map((trig, ti) => (
                        <div key={trig.id} style={{ background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 7, padding: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                            <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#c8963c', textTransform: 'uppercase', flex: 1 }}>{EVENT_LABELS[trig.event]}</span>
                            <button className={`vtt-pop__subtab ${trig.enabled ? 'vtt-pop__subtab--active' : ''}`} style={{ fontSize: '0.65rem', padding: '2px 5px' }}
                              onClick={() => updateTriggerField(ti, 'enabled', !trig.enabled)}>{trig.enabled ? 'ON' : 'OFF'}</button>
                            <button className="vtt-pop__btn vtt-pop__btn--danger" style={{ fontSize: '0.65rem', padding: '2px 5px', flex: 'none' }}
                              onClick={() => deleteTrigger(ti)}>✕</button>
                          </div>

                          <div className="vtt-pop__row" style={{ marginBottom: 5 }}>
                            <span className="vtt-pop__row-label" style={{ minWidth: 55 }}>Política</span>
                            <select value={trig.executionPolicy ?? 'always'} onChange={e => updateTriggerField(ti, 'executionPolicy', e.target.value)} className="vtt-pop__select">
                              {Object.entries(POLICY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                            </select>
                          </div>

                          {trig.executionPolicy === 'on_cooldown' && (
                            <div className="vtt-pop__row" style={{ marginBottom: 5 }}>
                              <span className="vtt-pop__row-label" style={{ minWidth: 55 }}>Espera</span>
                              <input type="number" min="500" step="500" value={trig.cooldown?.ms ?? 3000}
                                onChange={e => updateTriggerField(ti, 'cooldown', { type: trig.cooldown?.type ?? 'per_token', ms: parseInt(e.target.value) })}
                                style={{ width: 70, padding: '2px 5px', borderRadius: 4, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.05)', color: '#e8e8f0', fontSize: '0.75rem' }} />
                              <span className="vtt-pop__row-value">ms</span>
                            </div>
                          )}

                          <div style={{ marginTop: 6 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                              <span className="vtt-pop__label">Acciones</span>
                              <select className="vtt-pop__select" style={{ width: 'auto', fontSize: '0.68rem' }} value=""
                                onChange={e => { if (e.target.value) addAction(ti, e.target.value); e.target.value = ''; }}>
                                <option value="">+ Agregar acción</option>
                                {ACTION_TYPES.map(a => <option key={a.type} value={a.type}>{a.label}</option>)}
                              </select>
                            </div>

                            {(trig.actions ?? []).length === 0 ? (
                              <p className="vtt-pop__hint" style={{ fontSize: '0.68rem' }}>Sin acciones.</p>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                {(trig.actions ?? []).map((act, ai) => (
                                  <div key={act.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 6px', borderRadius: 5, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.07)' }}>
                                    <span style={{ flex: 1, fontSize: '0.72rem', color: '#e8e8f0' }}>{ACTION_TYPES.find(a => a.type === act.type)?.label ?? act.type}</span>
                                    {(act.type === 'show_note' || act.type === 'chat_message') && (
                                      <input placeholder="Mensaje..." value={act.text ?? ''}
                                        onChange={e => {
                                          const triggers = (selectedRegion.triggers ?? []).map((t, i) => {
                                            if (i !== ti) return t;
                                            return { ...t, actions: t.actions.map((a, j) => j === ai ? { ...a, text: e.target.value } : a) };
                                          });
                                          updateField('triggers', triggers);
                                        }}
                                        style={{ flex: 2, padding: '2px 5px', borderRadius: 4, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.05)', color: '#e8e8f0', fontSize: '0.7rem' }} />
                                    )}
                                    {(
                                      act.type === 'encounter_activate' ||
                                      act.type === 'encounter_hide'
                                    ) && (
                                      <input
                                        placeholder="Nombre del encuentro..."
                                        value={act.encounterName ?? ''}
                                        onChange={e => {
                                          const triggers = (selectedRegion.triggers ?? []).map((t, i) => {
                                            if (i !== ti) return t;

                                            return {
                                              ...t,
                                              actions: t.actions.map((a, j) =>
                                                j === ai
                                                  ? {
                                                      ...a,
                                                      encounterName: e.target.value,
                                                    }
                                                  : a
                                              ),
                                            };
                                          });

                                          updateField('triggers', triggers);
                                        }}
                                        style={{
                                          flex: 2,
                                          padding: '2px 5px',
                                          borderRadius: 4,
                                          border: '1px solid rgba(255,255,255,0.12)',
                                          background: 'rgba(255,255,255,0.05)',
                                          color: '#e8e8f0',
                                          fontSize: '0.7rem',
                                        }}
                                      />
                                    )}
                                    <button className="vtt-pop__btn vtt-pop__btn--danger" style={{ fontSize: '0.65rem', padding: '2px 4px', flex: 'none' }}
                                      onClick={() => deleteAction(ti, ai)}>✕</button>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
