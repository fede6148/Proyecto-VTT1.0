// ── src/components/table/gm-panel/tools/CompendiumTool.jsx ─────
import { useEffect, useMemo, useState } from 'react';

import { useCompendiumStore } from '@/store/compendium.store';
import { useEncounterStore } from '@/store/encounter.store';
import { useMapStore } from '@/store/map.store';
import { useUiStore } from '@/store/ui.store';

import styles from '../GMPanelToolbar.module.css';

const COMPENDIUM_TYPES = [
  { id: 'npc',        label: 'NPC' },
  { id: 'creature',   label: 'Creatures' },
  { id: 'monster',    label: 'Monsters' },
  { id: 'spell',      label: 'Spells' },
  { id: 'item',       label: 'Items' },
  { id: 'magic-item', label: 'Magic Items' },
];

const DEFAULT_FORM = {
  name: '',
  category: 'creature',
  imageUrl: '',
  description: '',
  tags: '',
  sizeInCells: 1,
  visionRadius: 6,
  hpCurrent: 10,
  hpMax: 10,
  ac: 10,
  speed: 30,
};

const toId = (value) => String(value?._id ?? value?.id ?? value ?? '');

const parseTags = (value) =>
  String(value ?? '')
    .split(',')
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);

const normalizeCategory = (category) => String(category ?? 'creature').trim().toLowerCase();

const categoryToType = (category) => {
  const value = normalizeCategory(category);

  if (value === 'npc' || value === 'humanoid') return 'npc';
  if (value === 'monster' || value === 'monsters') return 'monster';
  if (value === 'spell' || value === 'spells') return 'spell';
  if (value === 'item' || value === 'items') return 'item';
  if (value === 'magic-item' || value === 'magic item' || value === 'magic items') return 'magic-item';

  return 'creature';
};

const isTokenSpawnableType = (type) =>
  type === 'npc' ||
  type === 'creature' ||
  type === 'monster';

const isTokenSpawnableEntry = (entry) =>
  isTokenSpawnableType(categoryToType(entry?.category));

const creatureToForm = (creature) => ({
  name: creature.name ?? '',
  category: creature.category ?? 'creature',
  imageUrl: creature.imageUrl ?? '',
  description: creature.description ?? '',
  tags: (creature.tags ?? []).join(', '),
  sizeInCells: creature.sizeInCells ?? 1,
  visionRadius: creature.visionRadius ?? 6,
  hpCurrent: creature.hp?.current ?? creature.hp?.max ?? 10,
  hpMax: creature.hp?.max ?? creature.hp?.current ?? 10,
  ac: creature.stats?.ac ?? 10,
  speed: creature.stats?.speed ?? 30,
});

const buildPayload = (form) => ({
  name: form.name.trim(),
  category: form.category.trim() || 'creature',
  imageUrl: form.imageUrl.trim(),
  description: form.description.trim(),
  tags: parseTags(form.tags),
  sizeInCells: Number.parseInt(form.sizeInCells, 10) || 1,
  visionRadius: Number.parseInt(form.visionRadius, 10) || 0,
  hp: {
    current: Number.parseInt(form.hpCurrent, 10) || 0,
    max: Number.parseInt(form.hpMax, 10) || 0,
  },
  stats: {
    ac: Number.parseInt(form.ac, 10) || 10,
    speed: Number.parseInt(form.speed, 10) || 30,
  },
});

const getEntryIcon = (entry) => {
  const type = categoryToType(entry.category);

  if (entry.imageUrl) return null;
  if (type === 'npc') return '🧑';
  if (type === 'monster') return '👹';
  if (type === 'spell') return '✨';
  if (type === 'item') return '🎒';
  if (type === 'magic-item') return '💎';

  return '🐾';
};

const compactButtonStyle = {
  cursor: 'pointer',
  border: '1px solid rgba(255,255,255,.10)',
  borderRadius: 8,
  background: 'rgba(255,255,255,.05)',
  color: 'inherit',
  padding: '4px 7px',
  fontSize: 11,
  lineHeight: 1,
};

const compactListStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: 5,
  maxHeight: 430,
  overflow: 'auto',
  paddingRight: 4,
};

export function CompendiumTool({ campaignId, isGM }) {
  const addToast = useUiStore(s => s.addToast);
  const activeMap = useMapStore(s => s.activeMap);

  const encountersById = useEncounterStore(s => s.encounters);
  const loadEncounters = useEncounterStore(s => s.loadEncounters);

  const {
    creatures,
    isLoading,
    isSaving,
    error,
    query,
    category,
    setQuery,
    setCategory,
    list,
    create,
    update,
    remove,
  } = useCompendiumStore();

  const [mode, setMode] = useState('list');
  const [selectedId, setSelectedId] = useState(null);
  const [form, setForm] = useState(DEFAULT_FORM);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [selectedType, setSelectedType] = useState('creature');
  const [selectedEncounterId, setSelectedEncounterId] = useState('');

  const activeMapId = activeMap?._id ?? null;

  const entryList = useMemo(() => {
    return Object.values(creatures ?? {})
      .filter(entry => {
        if (!entry) return false;

        const type = categoryToType(entry.category);

        if (selectedType && type !== selectedType) return false;

        return true;
      })
      .sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
  }, [creatures, selectedType]);

  const selectedEntry = selectedId ? creatures[selectedId] : null;

  const categories = useMemo(() => {
    const set = new Set();

    Object.values(creatures ?? {}).forEach((entry) => {
      if (entry?.category) set.add(entry.category);
    });

    return [...set].sort((a, b) => a.localeCompare(b));
  }, [creatures]);

  const currentMapEncounters = useMemo(() => {
    return Object.values(encountersById ?? {})
      .filter(encounter => {
        if (!activeMapId) return false;
        return String(encounter.mapId) === String(activeMapId);
      })
      .sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
  }, [encountersById, activeMapId]);

  useEffect(() => {
    if (!campaignId) return;
    list(campaignId).catch(() => {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

  useEffect(() => {
    if (!isGM || !campaignId || !activeMapId) return;
    loadEncounters(campaignId, activeMapId);
  }, [isGM, campaignId, activeMapId, loadEncounters]);

  if (!isGM) return null;

  const reload = () => {
    list(campaignId).catch((err) => {
      addToast(err.response?.data?.error ?? 'Error al cargar compendium', 'error');
    });
  };

  const startCreate = () => {
    setSelectedId(null);
    setConfirmDeleteId(null);
    setForm({
      ...DEFAULT_FORM,
      category: selectedType === 'npc'
        ? 'npc'
        : selectedType,
    });
    setMode('create');
  };

  const startEdit = (entry) => {
    setSelectedId(toId(entry));
    setConfirmDeleteId(null);
    setForm(creatureToForm(entry));
    setMode('edit');
  };

  const handleSave = async () => {
    const payload = buildPayload(form);

    if (!payload.name) {
      addToast('El nombre es obligatorio', 'error');
      return;
    }

    try {
      if (mode === 'edit' && selectedId) {
        await update(campaignId, selectedId, payload);
        addToast('Entrada actualizada', 'success');
      } else {
        const created = await create(campaignId, payload);
        setSelectedId(toId(created));
        addToast('Entrada creada', 'success');
      }

      setMode('list');
    } catch (err) {
      addToast(err.response?.data?.error ?? 'Error al guardar entrada', 'error');
    }
  };

  const handleDelete = async (entryId) => {
    if (confirmDeleteId !== entryId) {
      setConfirmDeleteId(entryId);
      return;
    }

    try {
      await remove(campaignId, entryId);
      setConfirmDeleteId(null);
      setSelectedId(null);
      addToast('Entrada eliminada', 'success');
    } catch (err) {
      addToast(err.response?.data?.error ?? 'Error al eliminar entrada', 'error');
    }
  };

  const handleDragStart = (event, entry) => {
    if (!activeMap?._id) {
      event.preventDefault();
      addToast('No hay mapa activo para arrastrar la plantilla', 'error');
      return;
    }

    if (!isTokenSpawnableEntry(entry)) {
      event.preventDefault();
      addToast('Esta categoría todavía no se coloca como token en el mapa.', 'error');
      return;
    }

    const selectedEncounter = currentMapEncounters.find(
      encounter => String(encounter._id) === String(selectedEncounterId)
    );

    const payload = {
      type: 'compendium-template',
      creatureId: toId(entry),
      name: entry.name,
      category: entry.category,
      encounterId: selectedEncounter?._id ?? null,
      encounterName: selectedEncounter?.name ?? null,
    };

    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData('application/x-vtt-compendium-creature', JSON.stringify(payload));
    event.dataTransfer.setData('text/plain', entry.name ?? 'Compendium entry');
  };

  const handleFilterSubmit = (event) => {
    event.preventDefault();
    reload();
  };

  const renderForm = () => (
    <div className={styles.panelBody}>
      <section className={styles.section}>
        <h4>{mode === 'edit' ? 'Editar entrada' : 'Nueva entrada'}</h4>

        <div className={styles.field}>
          <label>Nombre</label>
          <input
            value={form.name}
            onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
            placeholder="Goblin, Bandido, Bola de fuego..."
          />
        </div>

        <div className={styles.field}>
          <label>Categoría</label>
          <select
            value={categoryToType(form.category)}
            onChange={(e) => {
              const type = e.target.value;
              setForm(f => ({
                ...f,
                category: type,
              }));
            }}
          >
            {COMPENDIUM_TYPES.map(type => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <label>Categoría interna / subtipo</label>
          <input
            value={form.category}
            onChange={(e) => setForm(f => ({ ...f, category: e.target.value }))}
            placeholder="npc, creature, monster, spell, item..."
          />
        </div>

        <div className={styles.field}>
          <label>Imagen URL</label>
          <input
            value={form.imageUrl}
            onChange={(e) => setForm(f => ({ ...f, imageUrl: e.target.value }))}
            placeholder="/uploads/..."
          />
        </div>

        <div className={styles.field}>
          <label>Tags separados por coma</label>
          <input
            value={form.tags}
            onChange={(e) => setForm(f => ({ ...f, tags: e.target.value }))}
            placeholder="goblin, cr-1-4, dungeon"
          />
        </div>

        <div className={styles.toolGrid}>
          <div className={styles.field}>
            <label>HP actual</label>
            <input
              type="number"
              value={form.hpCurrent}
              onChange={(e) => setForm(f => ({ ...f, hpCurrent: e.target.value }))}
            />
          </div>

          <div className={styles.field}>
            <label>HP máximo</label>
            <input
              type="number"
              value={form.hpMax}
              onChange={(e) => setForm(f => ({ ...f, hpMax: e.target.value }))}
            />
          </div>

          <div className={styles.field}>
            <label>AC</label>
            <input
              type="number"
              value={form.ac}
              onChange={(e) => setForm(f => ({ ...f, ac: e.target.value }))}
            />
          </div>

          <div className={styles.field}>
            <label>Velocidad</label>
            <input
              type="number"
              value={form.speed}
              onChange={(e) => setForm(f => ({ ...f, speed: e.target.value }))}
            />
          </div>

          <div className={styles.field}>
            <label>Tamaño</label>
            <input
              type="number"
              min="1"
              max="6"
              value={form.sizeInCells}
              onChange={(e) => setForm(f => ({ ...f, sizeInCells: e.target.value }))}
            />
          </div>

          <div className={styles.field}>
            <label>Visión</label>
            <input
              type="number"
              min="0"
              value={form.visionRadius}
              onChange={(e) => setForm(f => ({ ...f, visionRadius: e.target.value }))}
            />
          </div>
        </div>

        <div className={styles.field}>
          <label>Descripción</label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setForm(f => ({ ...f, description: e.target.value }))}
            placeholder="Notas privadas del GM, acciones, rasgos..."
          />
        </div>

        <div className={styles.toolGrid}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => setMode('list')}
            disabled={isSaving}
          >
            ← Cancelar
          </button>

          <button
            type="button"
            className={`${styles.actionButton} ${styles.actionButtonActive}`}
            onClick={handleSave}
            disabled={isSaving}
          >
            {isSaving ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </section>
    </div>
  );

  if (mode === 'create' || mode === 'edit') {
    return renderForm();
  }

  return (
    <div className={styles.panelBody}>
      <section className={styles.section}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 5,
        }}>
          {COMPENDIUM_TYPES.map(type => (
            <button
              key={type.id}
              type="button"
              onClick={() => {
                setSelectedType(type.id);
                setCategory('');
              }}
              className={`${styles.actionButton} ${selectedType === type.id ? styles.actionButtonActive : ''}`}
              title={type.label}
              style={{
                minHeight: 28,
                fontVariant: 'small-caps',
                fontSize: 11,
              }}
            >
              {type.label}
            </button>
          ))}
        </div>
      </section>

      <section className={styles.section}>
        <form onSubmit={handleFilterSubmit} className={styles.field}>
          <label>Buscar</label>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nombre, tag, categoría..."
          />
        </form>

        <div className={styles.field}>
          <label>Subcategoría</label>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setTimeout(reload, 0);
            }}
          >
            <option value="">Todas</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        <div className={styles.toolGrid}>
          <button
            type="button"
            className={styles.actionButton}
            onClick={reload}
          >
            🔄 Actualizar
          </button>

          <button
            type="button"
            className={`${styles.actionButton} ${styles.actionButtonActive}`}
            onClick={startCreate}
          >
            ＋ Nueva entrada
          </button>
        </div>

        {error && (
          <p style={{ margin: 0, color: '#ff9b9b', fontSize: 12 }}>
            {error}
          </p>
        )}
      </section>

      <section className={styles.section}>
        <h4>Encuentro destino</h4>

        <div className={styles.field}>
          <label>Asociar tokens arrastrados a</label>
          <select
            value={selectedEncounterId}
            onChange={(e) => setSelectedEncounterId(e.target.value)}
          >
            <option value="">Sin encuentro</option>

            {currentMapEncounters.map(encounter => (
              <option key={encounter._id} value={encounter._id}>
                {encounter.name}
              </option>
            ))}
          </select>
        </div>

        <p style={{ margin: 0, opacity: 0.58, fontSize: 11 }}>
          Arrastrá una plantilla al mapa. Si elegís un encuentro, el token nace asociado a ese encounter.
        </p>
      </section>

      <section className={styles.section}>
        <h4>Plantillas</h4>

        {isLoading ? (
          <p style={{ margin: 0, opacity: 0.7 }}>Cargando compendium…</p>
        ) : entryList.length === 0 ? (
          <p style={{ margin: 0, opacity: 0.7 }}>
            No hay entradas para esta categoría.
          </p>
        ) : (
          <div style={compactListStyle}>
            {entryList.map((entry) => {
              const entryId = toId(entry);
              const selected = selectedEntry && toId(selectedEntry) === entryId;
              const icon = getEntryIcon(entry);
              const tokenSpawnable = isTokenSpawnableEntry(entry);

              return (
                <article
                  key={entryId}
                  draggable={tokenSpawnable}
                  onDragStart={(event) => handleDragStart(event, entry)}
                  onClick={() => setSelectedId(entryId)}
                  title={tokenSpawnable
                    ? 'Arrastrar al mapa para crear token'
                    : 'Categoría preparada para futura ficha/uso, no crea token'}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '30px 1fr auto',
                    gap: 8,
                    alignItems: 'center',
                    padding: '7px 8px',
                    borderRadius: 10,
                    border: selected ? '1px solid rgba(240,192,64,.70)' : '1px solid rgba(255,255,255,.10)',
                    background: selected ? 'rgba(200,150,60,.10)' : 'rgba(0,0,0,.22)',
                    cursor: tokenSpawnable ? 'grab' : 'default',
                    minHeight: 42,
                    opacity: tokenSpawnable ? 1 : 0.72,
                  }}
                >
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      overflow: 'hidden',
                      background: 'rgba(255,255,255,.08)',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 16,
                    }}
                  >
                    {entry.imageUrl ? (
                      <img
                        src={entry.imageUrl}
                        alt=""
                        draggable={false}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : icon}
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <strong
                      style={{
                        display: 'block',
                        fontSize: 13,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {entry.name}
                    </strong>

                    <span
                      style={{
                        display: 'block',
                        opacity: 0.55,
                        fontSize: 10,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {entry.category ?? selectedType}
                      {entry.hp?.max ? ` · HP ${entry.hp.max}` : ''}
                      {entry.stats?.ac ? ` · AC ${entry.stats.ac}` : ''}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 4 }}>
                    {!tokenSpawnable && (
                      <span
                        title="Uso futuro: no se arrastra como token"
                        style={{
                          ...compactButtonStyle,
                          cursor: 'default',
                          opacity: 0.75,
                        }}
                      >
                        ⏳
                      </span>
                    )}

                    <button
                      type="button"
                      style={compactButtonStyle}
                      onClick={(event) => {
                        event.stopPropagation();
                        startEdit(entry);
                      }}
                      disabled={isSaving}
                      title="Editar"
                    >
                      ✎
                    </button>

                    <button
                      type="button"
                      style={{
                        ...compactButtonStyle,
                        borderColor: 'rgba(248,113,113,.30)',
                        color: confirmDeleteId === entryId ? '#fecaca' : 'inherit',
                      }}
                      onClick={(event) => {
                        event.stopPropagation();
                        handleDelete(entryId);
                      }}
                      disabled={isSaving}
                      title={confirmDeleteId === entryId ? 'Confirmar eliminación' : 'Eliminar'}
                    >
                      {confirmDeleteId === entryId ? '✓' : '×'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
