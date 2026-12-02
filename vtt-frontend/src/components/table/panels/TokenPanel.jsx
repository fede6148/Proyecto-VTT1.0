// ── src/components/table/TokenPanel.jsx ───────────────────────
// SESIÓN 22/05/2026
// Cambios:
//   - TokenInfoPanel: rediseño visual — thumbnail circular + HP bar + stats horizontales (CA, PP)
//   - Sin campo TS

import { useState, useRef, useEffect, useMemo } from 'react';
import { emitTokenCreate, emitTokenDelete, emitTokenHp, emitTokenUpdate } from '@/socket/emitters';
import { useMapStore }     from '@/store/map.store';
import { useUiStore }      from '@/store/ui.store';
import { useCharacterStore } from '@/store/character.store';
import { useEncounterStore } from '@/store/encounter.store';
import { Modal }           from '@/components/ui/Modal';
import { Input }           from '@/components/ui/Input';
import { Button }          from '@/components/ui/Button';
import styles              from './TokenPanel.module.css';

// ── Shared constants ──────────────────────────────────────────
const CONDITION_ICONS = {
  poisoned:'☠', paralyzed:'⚡', stunned:'💫', unconscious:'💀',
  invisible:'👻', frightened:'😱', prone:'⬇', restrained:'🔗',
  blinded:'🙈', charmed:'💕', dying:'❤️',
};

const getId = (value) => value?._id ?? value ?? '';

const getUserDisplayName = (memberOrUser) => {
  const user = memberOrUser?.userId ?? memberOrUser;
  const username = user?.username ?? memberOrUser?.username ?? null;
  const email = user?.email ?? memberOrUser?.email ?? null;
  const id = getId(user);
  const displayName = username ?? email ?? String(id).slice(0, 8);
  return email && email !== displayName ? `${displayName} — ${email}` : displayName;
};

const getCharacterOwnerId = (character) => getId(character?.ownerId);

const getCharacterLabel = (character) => {
  if (!character) return '';
  const owner = character.ownerId ? ` — ${getUserDisplayName(character.ownerId)}` : '';
  return `${character.name ?? 'Personaje sin nombre'}${owner}`;
};

const useCurrentMapEncounters = (campaignId, mapId) => {
  const encountersById = useEncounterStore(s => s.encounters);
  const loadEncounters = useEncounterStore(s => s.loadEncounters);

  useEffect(() => {
    if (!campaignId || !mapId) return;
    loadEncounters(campaignId, mapId);
  }, [campaignId, mapId, loadEncounters]);

  return useMemo(() => {
    if (!mapId) return [];

    return Object.values(encountersById ?? {})
      .filter(encounter =>
        String(encounter.mapId ?? '') === String(mapId)
      )
      .sort((a, b) =>
        String(a.name ?? '').localeCompare(String(b.name ?? ''))
      );
  }, [encountersById, mapId]);
};

const getEncounterId = (token) => getId(token?.encounterId);

const getVisionRangeFeet = (tokenOrForm = {}) => {
  const explicit = Number(tokenOrForm.visionRangeFeet);

  if (Number.isFinite(explicit) && explicit >= 0) {
    return Math.round(explicit / 5) * 5;
  }

  const legacyRadius = Number(tokenOrForm.visionRadius ?? 6);

  if (!Number.isFinite(legacyRadius) || legacyRadius <= 0) return 0;

  return Math.round((legacyRadius * 5) / 5) * 5;
};

const visionFeetToLegacyRadius = (feet) => {
  const value = Number(feet);

  if (!Number.isFinite(value) || value <= 0) return 0;

  return Math.round(value / 5);
};



// ─────────────────────────────────────────────────────────────
// PANEL INFO TOKEN SELECCIONADO — bottom-left sobre el canvas
// Diseño: thumbnail circular | nombre + HP bar | stats (CA / PP)
// ─────────────────────────────────────────────────────────────
export function TokenInfoPanel({ campaignId, isGM }) {
  const { tokens, selectedTokenId, deselectToken } = useMapStore();
  const token = selectedTokenId ? tokens[selectedTokenId] : null;

  const [editingHp, setEditingHp] = useState('');
  const [showHpEdit, setShowHpEdit] = useState(false);

  if (!token) return null;

  const hpRatio = token.hp?.max > 0
    ? Math.max(0, Math.min(1, token.hp.current / token.hp.max))
    : 0;
  const hpColor = hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#f87171';

  const handleHpKey = (e) => {
    if (e.key !== 'Enter') return;
    const val = parseInt(editingHp);
    if (!isNaN(val)) emitTokenHp(campaignId, token._id, val);
    setShowHpEdit(false);
    setEditingHp('');
  };

  const handleDelete = () => {
    if (confirm(`¿Eliminar el token "${token.name}"?`)) {
      emitTokenDelete(campaignId, token._id);
      deselectToken();
    }
  };

  const ac = token.stats?.ac ?? null;
  const pp = token.stats?.passivePerception ?? null;

  return (
    <div className={styles.infoPanel}>
      {/* Fila principal: thumb + info */}
      <div className={styles.infoPanelRow}>
        {/* Thumbnail circular */}
        <div className={styles.infoPanelThumb}>
          {token.imageUrl
            ? <img src={token.imageUrl} className={styles.infoPanelThumbImg} alt="" />
            : <span className={styles.infoPanelThumbInitial}>{(token.name?.[0] ?? '?').toUpperCase()}</span>
          }
        </div>

        {/* Centro: nombre + HP */}
        <div className={styles.infoPanelCenter}>
          <div className={styles.infoPanelNameRow}>
            <span className={styles.tokenName}>{token.name}</span>
            <button className={styles.closeBtn} onClick={deselectToken}>✕</button>
          </div>

          {token.hp?.max > 0 && (
            <div className={styles.hpSection}>
              <div className={styles.hpBar}>
                <div className={styles.hpFill} style={{ width: `${hpRatio * 100}%`, background: hpColor }} />
              </div>
              {showHpEdit
                ? <input
                    className={styles.hpInput}
                    value={editingHp}
                    onChange={e => setEditingHp(e.target.value)}
                    onKeyDown={handleHpKey}
                    onBlur={() => setShowHpEdit(false)}
                    placeholder={`${token.hp.current}/${token.hp.max}`}
                    autoFocus
                    type="number"
                  />
                : <span
                    className={styles.hpText}
                    onClick={() => { setShowHpEdit(true); setEditingHp(String(token.hp.current)); }}
                    title="Clic para editar HP"
                  >
                    ❤ {token.hp.current}/{token.hp.max}
                  </span>
              }
            </div>
          )}
        </div>

        {/* Derecha: stats rápidos */}
        {(ac !== null || pp !== null) && (
          <div className={styles.infoPanelStats}>
            {ac !== null && (
              <div className={styles.infoPanelStat}>
                <span className={styles.infoPanelStatVal}>{ac}</span>
                <span className={styles.infoPanelStatLbl}>CA</span>
              </div>
            )}
            {pp !== null && (
              <div className={styles.infoPanelStat}>
                <span className={styles.infoPanelStatVal}>{pp}</span>
                <span className={styles.infoPanelStatLbl}>PP</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Visión rápida GM */}
      {isGM && (
        <div className={styles.infoVisionLine}>
          <span>{token.visionEnabled === false ? '👁‍🗨 Visión apagada' : '👁 Visión activa'}</span>
          <strong>{getVisionRangeFeet(token)} ft</strong>
        </div>
      )}

      {/* Condiciones */}
      {token.conditions?.length > 0 && (
        <div className={styles.conditions}>
          {token.conditions.map(c => (
            <span key={c} className={styles.condition}>{CONDITION_ICONS[c]} {c}</span>
          ))}
        </div>
      )}

      {/* Botón eliminar (GM) */}
      {isGM && (
        <button className={styles.deleteBtn} onClick={handleDelete}>🗑 Eliminar token</button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// MENÚ CONTEXTUAL — clic derecho sobre token
// ─────────────────────────────────────────────────────────────
export function TokenContextMenu({ token, x, y, campaignId, onClose, isGM }) {
  const { deselectToken } = useMapStore();
  const { addToast }      = useUiStore();
  const menuRef           = useRef(null);

  const [showStats, setShowStats] = useState(false);
  const [showEdit,  setShowEdit]  = useState(false);
  const [showDup,   setShowDup]   = useState(false);
  const [showSize,  setShowSize]  = useState(false);

  const [pos, setPos] = useState({ x, y });
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    const rect = menu.getBoundingClientRect();
    let nx = x, ny = y;
    if (x + rect.width  > window.innerWidth)  nx = x - rect.width;
    if (y + rect.height > window.innerHeight) ny = y - rect.height;
    setPos({ x: Math.max(4, nx), y: Math.max(4, ny) });
  }, [x, y]);

  useEffect(() => {
    const handler = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const handleDelete = () => {
    if (confirm(`¿Eliminar el token "${token.name}"?`)) {
      emitTokenDelete(campaignId, token._id);
      deselectToken();
    }
    onClose();
  };

  const handleDuplicate = (qty = 1) => {
    const hasOwner = Boolean(token.ownerId) || Boolean(token.characterId);

    for (let i = 0; i < qty; i++) {
      emitTokenCreate(campaignId, {
        mapId: token.mapId ?? useMapStore.getState().activeMap?._id,
        name: `${token.name} (copia)`,
        imageUrl: token.imageUrl,
        col: token.col + i + 1,
        row: token.row,
        isPlayerToken: token.isPlayerToken,
        isVisible: token.isPlayerToken || hasOwner ? true : (token.isVisible ?? true),
        encounterId: !token.isPlayerToken && !hasOwner
          ? getEncounterId(token) || null
          : null,
        visibilityGroup: !token.isPlayerToken && !hasOwner
          ? token.visibilityGroup ?? null
          : null,
        visionEnabled: token.visionEnabled ?? true,
        visionRangeFeet: getVisionRangeFeet(token),
        visionRadius: token.visionRadius,
        sizeInCells: token.sizeInCells ?? 1,
        hp: { ...token.hp },
        ownerId: token.ownerId ?? null,
        characterId: token.characterId ?? null,
      });
    }

    addToast(`Token duplicado ×${qty}`, 'success');
    onClose();
  };

  const handleSizeChange = (size) => {
    emitTokenUpdate(campaignId, token._id, { sizeInCells: size });
    onClose();
  };

  if (showStats) {
    return (
      <TokenStatsSheet
        token={token}
        campaignId={campaignId}
        isGM={isGM}
        onClose={() => { setShowStats(false); onClose(); }}
      />
    );
  }

  if (showEdit) {
    return (
      <TokenEditModal
        token={token}
        campaignId={campaignId}
        isGM={isGM}
        onClose={() => { setShowEdit(false); onClose(); }}
      />
    );
  }

  return (
    <div ref={menuRef} className={styles.contextMenu} style={{ left: pos.x, top: pos.y }}>
      <div className={styles.ctxHeader}>
        <div className={styles.ctxTokenThumb}>
          {token.imageUrl
            ? <img src={token.imageUrl} className={styles.ctxThumbImg} alt="" />
            : <span className={styles.ctxThumbInitial}>{(token.name?.[0] ?? '?').toUpperCase()}</span>
          }
        </div>
        <div className={styles.ctxTokenInfo}>
          <span className={styles.ctxTokenName}>{token.name}</span>
          <span className={styles.ctxTokenType}>{token.isPlayerToken ? 'Personaje jugador' : token.ownerId ? 'NPC de Party' : 'NPC / Criatura'}</span>
        </div>
      </div>

      <div className={styles.ctxDivider} />

      <button className={styles.ctxItem} onClick={() => setShowStats(true)}>
        <span className={styles.ctxIcon}>📋</span>
        <span>Planilla de stats</span>
      </button>

      {isGM && (
        <>
          <button className={styles.ctxItem} onClick={() => setShowEdit(true)}>
            <span className={styles.ctxIcon}>✏️</span>
            <span>Editar token</span>
          </button>

          <div className={styles.ctxItemGroup}>
            <button className={styles.ctxItem} onClick={() => setShowSize(v => !v)}>
              <span className={styles.ctxIcon}>⬛</span>
              <span>Tamaño ({token.sizeInCells ?? 1} celda{(token.sizeInCells ?? 1) > 1 ? 's' : ''})</span>
              <span className={styles.ctxChevron}>{showSize ? '▴' : '▾'}</span>
            </button>
            {showSize && (
              <div className={styles.ctxSizeGrid}>
                {[1, 2, 3, 4].map(s => (
                  <button
                    key={s}
                    className={`${styles.ctxSizeBtn} ${(token.sizeInCells ?? 1) === s ? styles.ctxSizeBtnActive : ''}`}
                    onClick={() => handleSizeChange(s)}
                  >
                    {s}×{s}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={styles.ctxItemGroup}>
            <button className={styles.ctxItem} onClick={() => setShowDup(v => !v)}>
              <span className={styles.ctxIcon}>📋</span>
              <span>Duplicar</span>
              <span className={styles.ctxChevron}>{showDup ? '▴' : '▾'}</span>
            </button>
            {showDup && (
              <div className={styles.ctxDupRow}>
                {[1, 2, 3, 5].map(n => (
                  <button key={n} className={styles.ctxDupBtn} onClick={() => handleDuplicate(n)}>
                    ×{n}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className={styles.ctxDivider} />

          <button className={`${styles.ctxItem} ${styles.ctxItemDanger}`} onClick={handleDelete}>
            <span className={styles.ctxIcon}>🗑</span>
            <span>Eliminar token</span>
          </button>
        </>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// MODAL EDICIÓN DE TOKEN
// ─────────────────────────────────────────────────────────────
function TokenEditModal({ token, campaignId, onClose }) {
  const { addToast }      = useUiStore();
  const campaignMembers   = useUiStore(s => s.campaignMembers);
  const charactersById    = useCharacterStore(s => s.characters);
  const characters        = useMemo(() => Object.values(charactersById ?? {}), [charactersById]);
  const activeMap         = useMapStore(s => s.activeMap);
  const activeMapId       = activeMap?._id ?? activeMap?.id ?? token.mapId ?? null;
  const encounters        = useCurrentMapEncounters(campaignId, activeMapId);

  const [form, setForm] = useState({
    name: token.name ?? '',
    imageUrl: token.imageUrl ?? '',
    isPlayerToken: token.isPlayerToken ?? false,
    isVisible: token.isVisible ?? true,
    encounterId: getEncounterId(token),
    visibilityGroup: token.visibilityGroup ?? '',
    visionEnabled: token.visionEnabled ?? true,
    visionRangeFeet: getVisionRangeFeet(token),
    visionRadius: token.visionRadius ?? 6,
    sizeInCells: token.sizeInCells ?? 1,
    ownerId: getId(token.ownerId),
    characterId: getId(token.characterId),
    hp: {
      current: token.hp?.current ?? 20,
      max: token.hp?.max ?? 20,
    },
  });
  const [saving, setSaving] = useState(false);

  const CONDITIONS_LIST = [
    'poisoned','paralyzed','stunned','unconscious','invisible',
    'frightened','prone','restrained','blinded','charmed','dying',
  ];
  const [conditions, setConditions] = useState(token.conditions ?? []);

  const toggleCond = (c) =>
    setConditions(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);

  const selectedCharacter = characters.find(c => getId(c) === form.characterId) ?? null;

const handleCharacterChange = (characterId) => {
  const character =
    characters.find(c => getId(c) === characterId) ?? null;

  setForm(f => ({
    ...f,
    characterId,

    ownerId: character
      ? getCharacterOwnerId(character)
      : '',

    encounterId: character
      ? ''
      : f.encounterId,

    visibilityGroup: character
      ? ''
      : f.visibilityGroup,

    isVisible: character
      ? true
      : f.isVisible,
  }));
};

const handleSave = () => {
  if (!form.name.trim()) return;

  const hasOwner =
    Boolean(form.ownerId) ||
    Boolean(form.characterId);

  const isPlayerToken =
    Boolean(form.isPlayerToken);

  const selectedEncounter = encounters.find(
    encounter => String(encounter._id) === String(form.encounterId)
  );

  if (isPlayerToken && !hasOwner) {
    addToast('El personaje jugador debe estar controlado por un jugador.', 'error');
    return;
  }

  setSaving(true);

  const payload = {
    name: form.name.trim(),
    imageUrl: form.imageUrl.trim() || null,

    isPlayerToken,

    isVisible: isPlayerToken || hasOwner
      ? true
      : selectedEncounter
        ? Boolean(selectedEncounter.visible)
        : (form.isVisible ?? true),

    encounterId: !isPlayerToken && !hasOwner
      ? selectedEncounter?._id ?? null
      : null,

    visibilityGroup: !isPlayerToken && !hasOwner
      ? selectedEncounter?.name ?? null
      : null,

    visionEnabled: Boolean(form.visionEnabled),
    visionRangeFeet: getVisionRangeFeet(form),
    // Compatibilidad backend anterior: se conserva el radio en celdas.
    visionRadius: visionFeetToLegacyRadius(form.visionRangeFeet),
    sizeInCells: parseInt(form.sizeInCells, 10) || 1,
    characterId: form.characterId || null,
    conditions,

    hp: {
      current: parseInt(form.hp.current) || 0,
      max: parseInt(form.hp.max) || 1,
    },
  };

  if (form.ownerId) {
    payload.ownerId = form.ownerId;
  } else {
    payload.ownerId = null;
  }

  emitTokenUpdate(campaignId, token._id, payload);

  addToast('Token actualizado', 'success');
  setSaving(false);
  onClose();
};

  const setHp = (field, value) => setForm(f => ({ ...f, hp: { ...f.hp, [field]: value } }));

  return (
    <Modal isOpen onClose={onClose} title={`Editar: ${token.name}`}>
      <div className={styles.editModalBody}>
        <div className={styles.editImgRow}>
          <div className={styles.editThumb}>
            {form.imageUrl
              ? <img src={form.imageUrl} className={styles.editThumbImg} alt="" />
              : <span className={styles.editThumbInitial}>{(form.name?.[0] ?? '?').toUpperCase()}</span>
            }
          </div>
          <Input label="URL de imagen" value={form.imageUrl}
            onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))}
            placeholder="https://…" />
        </div>

        <Input label="Nombre" value={form.name}
          onChange={e => setForm(f => ({ ...f, name: e.target.value }))} autoFocus />

        <div className={styles.editRow}>
          <Input label="HP actual" type="number" min="0"
            value={form.hp.current} onChange={e => setHp('current', e.target.value)} />
          <Input label="HP máximo" type="number" min="1"
            value={form.hp.max} onChange={e => setHp('max', e.target.value)} />
        </div>

        <div className={styles.editRow}>
          <Input label="Tamaño (celdas)" type="number" min="1" max="4"
            value={form.sizeInCells} onChange={e => setForm(f => ({ ...f, sizeInCells: e.target.value }))} />
        </div>

        <div className={styles.visionSection}>
          <div className={styles.visionHeader}>
            <span className={styles.visionTitle}>Visión</span>
            <span className={styles.visionBadge}>
              {form.visionEnabled ? 'Activa' : 'Apagada'}
            </span>
          </div>

          <label className={styles.visionToggle}>
            <input
              type="checkbox"
              checked={form.visionEnabled ?? true}
              onChange={e =>
                setForm(f => ({
                  ...f,
                  visionEnabled: e.target.checked,
                }))
              }
            />
            <span>Aporta visión dinámica</span>
          </label>

          <div className={styles.visionGrid}>
            <Input
              label="Rango de visión"
              type="number"
              min="0"
              max="300"
              step="5"
              value={form.visionRangeFeet}
              disabled={!form.visionEnabled}
              onChange={e =>
                setForm(f => ({
                  ...f,
                  visionRangeFeet: e.target.value,
                }))
              }
            />

            <div className={styles.visionHelpBox}>
              <strong>{getVisionRangeFeet(form)}</strong>
              <span>pies</span>
            </div>
          </div>

          <small className={styles.visionHint}>
            Visión 360° por radio real, bloqueada por paredes, puertas cerradas y ventanas según apertura.
          </small>
        </div>

        <div className={styles.ownerSection}>
          <span className={styles.ownerLabel}>Tipo de token</span>

          <select
            className={styles.ownerSelect}
            value={form.isPlayerToken ? 'pc' : 'npc'}
            onChange={e => {
              const isPc = e.target.value === 'pc';

              setForm(f => ({
                ...f,
                isPlayerToken: isPc,
                isVisible: isPc ? true : f.isVisible,
                encounterId: isPc ? '' : f.encounterId,
                visibilityGroup: isPc ? '' : f.visibilityGroup,
              }));
            }}
          >
            <option value="npc">NPC / criatura</option>
            <option value="pc">Personaje jugador principal</option>
          </select>
        </div>

        <small style={{ opacity: 0.75 }}>
          Los tokens controlados por jugadores revelan niebla automáticamente.
        </small>

        {!form.isPlayerToken && !form.ownerId && !form.characterId && (
          <div className={styles.ownerSection}>
            <span className={styles.ownerLabel}>Encuentro</span>
            <select
              className={styles.ownerSelect}
              value={form.encounterId ?? ''}
              onChange={e => {
                const encounterId = e.target.value;
                const encounter = encounters.find(
                  enc => String(enc._id) === String(encounterId)
                );

                setForm(f => ({
                  ...f,
                  encounterId,
                  visibilityGroup: encounter?.name ?? '',
                  isVisible: encounter
                    ? Boolean(encounter.visible)
                    : f.isVisible,
                }));
              }}
            >
              <option value="">— Sin encuentro —</option>
              {encounters.map(encounter => (
                <option key={encounter._id} value={encounter._id}>
                  {encounter.name}
                </option>
              ))}
            </select>

            {encounters.length === 0 && (
              <small style={{ opacity: 0.75 }}>
                Este mapa no tiene encuentros creados. Crealos desde Tokens → Encuentros.
              </small>
            )}
          </div>
        )}

        {!form.isPlayerToken && (form.ownerId || form.characterId) && (
          <small style={{ opacity: 0.75 }}>
            Este token está en Party porque está controlado por un jugador. También revela niebla automáticamente.
          </small>
        )}

        <label className={styles.checkLabel}>
          <input
            type="checkbox"
            checked={form.isVisible ?? true}
            disabled={form.isPlayerToken || !!form.ownerId || !!form.characterId || !!form.encounterId}
            onChange={e =>
              setForm(f => ({
                ...f,
                isVisible: e.target.checked,
              }))
            }
          />
          Visible para jugadores
        </label>

        {characters.length > 0 && (
          <div className={styles.ownerSection}>
            <span className={styles.ownerLabel}>Personaje vinculado</span>
            <select
              className={styles.ownerSelect}
              value={form.characterId}
              onChange={e => handleCharacterChange(e.target.value)}
            >
              <option value="">— Sin personaje —</option>
              {characters.map(character => (
                <option key={character._id} value={character._id}>
                  {getCharacterLabel(character)}
                </option>
              ))}
            </select>
          </div>
        )}

        {campaignMembers.length > 0 && (
          <div className={styles.ownerSection}>
            <span className={styles.ownerLabel}>Controlado por jugador</span>
            <select
              className={styles.ownerSelect}
              value={form.ownerId}
              disabled={!!form.characterId}
              onChange={e => {
                const ownerId = e.target.value;

                setForm(f => ({
                  ...f,
                  ownerId,
                  encounterId: ownerId ? '' : f.encounterId,
                  visibilityGroup: ownerId ? '' : f.visibilityGroup,
                  isVisible: ownerId ? true : f.isVisible,
                }));
              }}
            >
              <option value="">— Sólo GM / sin jugador asignado —</option>
              {campaignMembers.map(m => {
                const uid = getId(m.userId);
                return <option key={uid} value={uid}>{getUserDisplayName(m)} ({m.role})</option>;
              })}
            </select>
            {selectedCharacter && (
              <small style={{ opacity: 0.75 }}>
                El jugador controlador se toma automáticamente del personaje.
              </small>
            )}
          </div>
        )}

        <div className={styles.condsSection}>
          <span className={styles.condsTitle}>Condiciones</span>
          <div className={styles.condsPills}>
            {CONDITIONS_LIST.map(c => (
              <button
                key={c}
                className={`${styles.condPill} ${conditions.includes(c) ? styles.condPillOn : ''}`}
                onClick={() => toggleCond(c)}
              >
                {CONDITION_ICONS[c]} {c}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.editActions}>
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleSave} isLoading={saving}>Guardar</Button>
        </div>
      </div>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────
// PLANILLA DE STATS
// ─────────────────────────────────────────────────────────────
function TokenStatsSheet({ token, campaignId, isGM, onClose }) {
  const [editing, setEditing] = useState(false);
  const [stats, setStats] = useState({
    str: token.stats?.str ?? 10,
    dex: token.stats?.dex ?? 10,
    con: token.stats?.con ?? 10,
    int: token.stats?.int ?? 10,
    wis: token.stats?.wis ?? 10,
    cha: token.stats?.cha ?? 10,
    ac:  token.stats?.ac  ?? 10,
    speed: token.stats?.speed ?? 30,
    initiative: token.stats?.initiative ?? 0,
    passivePerception: token.stats?.passivePerception ?? 10,
    notes: token.stats?.notes ?? '',
  });

  const mod = (v) => { const m = Math.floor((v - 10) / 2); return m >= 0 ? `+${m}` : `${m}`; };

  const handleSave = () => {
    emitTokenUpdate(campaignId, token._id, { stats });
    setEditing(false);
  };

  const STAT_NAMES  = ['str','dex','con','int','wis','cha'];
  const STAT_LABELS = { str:'FUE', dex:'DES', con:'CON', int:'INT', wis:'SAB', cha:'CAR' };

  const hpRatio = token.hp?.max > 0
    ? Math.max(0, Math.min(1, token.hp.current / token.hp.max))
    : 0;

  return (
    <Modal isOpen onClose={onClose} title={`📋 ${token.name}`}>
      <div className={styles.statsSheet}>
        <div className={styles.statsTopRow}>
          <div className={styles.statsTokenThumb}>
            {token.imageUrl
              ? <img src={token.imageUrl} className={styles.statsThumbImg} alt="" />
              : <span className={styles.statsThumbInitial}>{(token.name?.[0] ?? '?').toUpperCase()}</span>
            }
          </div>
          <div className={styles.statsHpBlock}>
            <div className={styles.statsHpBar}>
              <div className={styles.statsHpFill} style={{
                width: `${hpRatio * 100}%`,
                background: hpRatio > 0.5 ? '#4ade80' : hpRatio > 0.25 ? '#facc15' : '#f87171',
              }} />
            </div>
            <span className={styles.statsHpText}>❤ {token.hp?.current ?? 0} / {token.hp?.max ?? 0}</span>
          </div>
          <div className={styles.statsQuick}>
            <span className={styles.statsQuickItem}><b>CA</b> {stats.ac}</span>
            <span className={styles.statsQuickItem}><b>Vel</b> {stats.speed} ft</span>
            <span className={styles.statsQuickItem}><b>Init</b> {stats.initiative >= 0 ? `+${stats.initiative}` : stats.initiative}</span>
          </div>
        </div>

        <div className={styles.statsGrid}>
          {STAT_NAMES.map(s => (
            <div key={s} className={styles.statCell}>
              <span className={styles.statLabel}>{STAT_LABELS[s]}</span>
              {editing
                ? <input className={styles.statInput} type="number" min="1" max="30"
                    value={stats[s]}
                    onChange={e => setStats(prev => ({ ...prev, [s]: parseInt(e.target.value) || 10 }))} />
                : <span className={styles.statValue}>{stats[s]}</span>
              }
              <span className={styles.statMod}>{mod(stats[s])}</span>
            </div>
          ))}
        </div>

        {editing && (
          <div className={styles.statsExtras}>
            <div className={styles.editRow}>
              <Input label="Clase de Armadura" type="number" min="0"
                value={stats.ac} onChange={e => setStats(p => ({ ...p, ac: parseInt(e.target.value) || 0 }))} />
              <Input label="Velocidad (ft)" type="number" min="0" step="5"
                value={stats.speed} onChange={e => setStats(p => ({ ...p, speed: parseInt(e.target.value) || 0 }))} />
            </div>
            <div className={styles.editRow}>
              <Input label="Iniciativa" type="number"
                value={stats.initiative} onChange={e => setStats(p => ({ ...p, initiative: parseInt(e.target.value) || 0 }))} />
              <Input label="Percepción pasiva" type="number"
                value={stats.passivePerception} onChange={e => setStats(p => ({ ...p, passivePerception: parseInt(e.target.value) || 0 }))} />
            </div>
          </div>
        )}

        {token.conditions?.length > 0 && (
          <div className={styles.statsConditions}>
            {token.conditions.map(c => (
              <span key={c} className={styles.condition}>{CONDITION_ICONS[c]} {c}</span>
            ))}
          </div>
        )}

        <div className={styles.statsNotesBlock}>
          <span className={styles.statsNotesLabel}>Notas</span>
          {editing
            ? <textarea className={styles.statsNotesArea}
                value={stats.notes}
                onChange={e => setStats(p => ({ ...p, notes: e.target.value }))}
                placeholder="Habilidades especiales, rasgos, descripción…"
                rows={3} />
            : <p className={styles.statsNotesText}>{stats.notes || '—'}</p>
          }
        </div>

        {isGM && (
          <div className={styles.editActions}>
            {editing
              ? <>
                  <Button variant="secondary" onClick={() => setEditing(false)}>Cancelar</Button>
                  <Button onClick={handleSave}>Guardar stats</Button>
                </>
              : <Button onClick={() => setEditing(true)}>✏ Editar stats</Button>
            }
          </div>
        )}
      </div>
    </Modal>
  );
}

// ─────────────────────────────────────────────────────────────
// MODAL CREAR TOKEN
// ─────────────────────────────────────────────────────────────
export function CreateTokenModal({ isOpen, onClose, campaignId, mapId, col, row }) {
  const campaignMembers = useUiStore(s => s.campaignMembers);
  const charactersById  = useCharacterStore(s => s.characters);
  const characters      = useMemo(() => Object.values(charactersById ?? {}), [charactersById]);
  const encounters = useCurrentMapEncounters(campaignId, mapId);

  const [form, setForm] = useState({
    name: '',
    imageUrl: '',
    isPlayerToken: false,
    isVisible: true,
    encounterId: '',
    visibilityGroup: '',
    visionEnabled: true,
    visionRangeFeet: 30,
    visionRadius: 6,
    ownerId: '',
    characterId: '',
    hp: { current: 20, max: 20 },
    sizeInCells: 1,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

const handleSubmit = (e) => {
  e?.preventDefault();

  if (!form.name.trim()) {
    setError('El nombre es obligatorio');
    return;
  }

  if (!mapId) {
    setError('No hay mapa activo. Activá un mapa primero.');
    return;
  }

  if (form.isPlayerToken && !form.ownerId && !form.characterId) {
    setError('El personaje jugador debe estar controlado por un jugador.');
    return;
  }

  const hasOwner =
    Boolean(form.ownerId) ||
    Boolean(form.characterId);

  const isPlayerToken =
    Boolean(form.isPlayerToken);

  const selectedEncounter = encounters.find(
    encounter => String(encounter._id) === String(form.encounterId)
  );

  setError('');
  setLoading(true);

  emitTokenCreate(campaignId, {
    mapId,
    name: form.name.trim(),
    imageUrl: form.imageUrl.trim() || null,
    col,
    row,

    isPlayerToken,

    // Si es token de jugador o NPC asignado a jugador,
    // siempre queda visible y fuera de encuentros.
    isVisible: isPlayerToken || hasOwner
      ? true
      : selectedEncounter
        ? Boolean(selectedEncounter.visible)
        : (form.isVisible ?? true),

    encounterId: !isPlayerToken && !hasOwner
      ? selectedEncounter?._id ?? null
      : null,

    visibilityGroup: !isPlayerToken && !hasOwner
      ? selectedEncounter?.name ?? null
      : null,

    visionEnabled: Boolean(form.visionEnabled),
    visionRangeFeet: getVisionRangeFeet(form),
    visionRadius: visionFeetToLegacyRadius(form.visionRangeFeet),
    sizeInCells: parseInt(form.sizeInCells) || 1,

    ownerId: form.ownerId || null,
    characterId: form.characterId || null,

    hp: {
      current: parseInt(form.hp.current) || 0,
      max: parseInt(form.hp.max) || 1,
    },
    conditions: [],
    stats: {},
  });

  setLoading(false);
  onClose();

  setForm({
    name: '',
    imageUrl: '',
    isPlayerToken: false,
    isVisible: true,
    encounterId: '',
    visibilityGroup: '',
    visionEnabled: true,
    visionRangeFeet: 30,
    visionRadius: 6,
    ownerId: '',
    characterId: '',
    hp: { current: 20, max: 20 },
    sizeInCells: 1,
  });
};

  const selectedCharacter = characters.find(c => getId(c) === form.characterId) ?? null;

  const setHp = (field, value) => setForm(f => ({ ...f, hp: { ...f.hp, [field]: value } }));

 return (
  <Modal isOpen={isOpen} onClose={onClose} title={`Nuevo token (${col}, ${row})`} size="sm">
    <form onSubmit={handleSubmit} className={styles.form}>
      <Input
        label="Nombre"
        value={form.name}
        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
        placeholder="Goblin, Aragorn…"
        error={error}
        autoFocus
      />

      <Input
        label="URL de imagen (opcional)"
        value={form.imageUrl}
        onChange={e => setForm(f => ({ ...f, imageUrl: e.target.value }))}
        placeholder="https://…"
      />

      <div className={styles.row}>
        <Input
          label="HP actual"
          type="number"
          min="0"
          value={form.hp.current}
          onChange={e => setHp('current', e.target.value)}
        />
        <Input
          label="HP máximo"
          type="number"
          min="1"
          value={form.hp.max}
          onChange={e => setHp('max', e.target.value)}
        />
      </div>

      <div className={styles.row}>
        <Input
          label="Tamaño (celdas)"
          type="number"
          min="1"
          max="4"
          value={form.sizeInCells}
          onChange={e => setForm(f => ({ ...f, sizeInCells: e.target.value }))}
        />
        <Input
          label="Visión (pies)"
          type="number"
          min="0"
          max="300"
          step="5"
          value={form.visionRangeFeet}
          onChange={e => setForm(f => ({ ...f, visionRangeFeet: e.target.value }))}
        />
      </div>

      <div className={styles.ownerSection}>
        <span className={styles.ownerLabel}>Tipo de token</span>

        <select
          className={styles.ownerSelect}
          value={form.isPlayerToken ? 'pc' : 'npc'}
          onChange={e => {
            const isPc = e.target.value === 'pc';

            setForm(f => ({
              ...f,
              isPlayerToken: isPc,
              isVisible: isPc ? true : f.isVisible,
              visibilityGroup: isPc ? '' : f.visibilityGroup,
            }));
          }}
        >
          <option value="npc">NPC / criatura</option>
          <option value="pc">Personaje jugador principal</option>
        </select>
      </div>

      <small style={{ opacity: 0.75 }}>
        Los tokens controlados por jugadores revelan niebla automáticamente.
      </small>

      {characters.length > 0 && (
        <div className={styles.ownerSection}>
          <span className={styles.ownerLabel}>Personaje vinculado</span>
          <select
            className={styles.ownerSelect}
            value={form.characterId}
            onChange={e => {
              const characterId = e.target.value;
              const character = characters.find(c => getId(c) === characterId) ?? null;

              setForm(f => ({
                ...f,
                characterId,
                ownerId: character ? getCharacterOwnerId(character) : '',
                encounterId: character ? '' : f.encounterId,
                visibilityGroup: character ? '' : f.visibilityGroup,
                isVisible: character ? true : f.isVisible,
              }));
            }}
          >
            <option value="">— Sin personaje —</option>
            {characters.map(character => (
              <option key={character._id} value={character._id}>
                {getCharacterLabel(character)}
              </option>
            ))}
          </select>
        </div>
      )}

      {campaignMembers.length > 0 && (
        <div className={styles.ownerSection}>
          <span className={styles.ownerLabel}>Controlado por jugador</span>
          <select
            className={styles.ownerSelect}
            value={form.ownerId}
            disabled={!!form.characterId}
            onChange={e => {
              const ownerId = e.target.value;

              setForm(f => ({
                ...f,
                ownerId,
                visibilityGroup: ownerId ? '' : f.visibilityGroup,
                isVisible: ownerId ? true : f.isVisible,
              }));
            }}
          >
            <option value="">— Sólo GM / sin jugador asignado —</option>
            {campaignMembers.map(m => {
              const uid = getId(m.userId);
              return (
                <option key={uid} value={uid}>
                  {getUserDisplayName(m)} ({m.role})
                </option>
              );
            })}
          </select>

          {selectedCharacter && (
            <small style={{ opacity: 0.75 }}>
              El jugador controlador se toma automáticamente del personaje.
            </small>
          )}
        </div>
      )}

      {!form.isPlayerToken && !form.ownerId && !form.characterId && (
        <div className={styles.ownerSection}>
          <span className={styles.ownerLabel}>Encuentro</span>
          <select
            className={styles.ownerSelect}
            value={form.encounterId ?? ''}
            onChange={e => {
              const encounterId = e.target.value;
              const encounter = encounters.find(
                enc => String(enc._id) === String(encounterId)
              );

              setForm(f => ({
                ...f,
                encounterId,
                visibilityGroup: encounter?.name ?? '',
                isVisible: encounter
                  ? Boolean(encounter.visible)
                  : f.isVisible,
              }));
            }}
          >
            <option value="">— Sin encuentro —</option>
            {encounters.map(encounter => (
              <option key={encounter._id} value={encounter._id}>
                {encounter.name}
              </option>
            ))}
          </select>

          {encounters.length === 0 && (
            <small style={{ opacity: 0.75 }}>
              Este mapa no tiene encuentros creados. Crealos desde Tokens → Encuentros.
            </small>
          )}
        </div>
      )}

      {!form.isPlayerToken && (form.ownerId || form.characterId) && (
        <small style={{ opacity: 0.75 }}>
          Este token está en Party porque está controlado por un jugador. También revela niebla automáticamente.
        </small>
      )}

      <label className={styles.checkLabel}>
        <input
          type="checkbox"
          checked={form.isVisible ?? true}
          disabled={form.isPlayerToken || !!form.ownerId || !!form.characterId || !!form.encounterId}
          onChange={e =>
            setForm(f => ({
              ...f,
              isVisible: e.target.checked,
            }))
          }
        />
        Visible para jugadores
      </label>

      {!mapId && (
        <p style={{ color: '#f87171', fontSize: '0.8rem', margin: 0 }}>
          ⚠ No hay mapa activo
        </p>
      )}

      <div className={styles.actions}>
        <Button type="button" variant="secondary" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="button" onClick={handleSubmit} isLoading={loading} disabled={!mapId}>
          Crear token
        </Button>
      </div>
    </form>
  </Modal>
);
}