// ── src/components/table/RightPanel.jsx ───────────────────────
// Panel derecho: Chat | Notas CRUD | Dados (tab en el header)

import { useState, useRef, useEffect } from 'react';
import { useChatStore }   from '@/store/chat.store';
import { emitChatMessage, emitChatHistory, emitDiceRoll } from '@/socket/emitters';
import { buildExpression } from '@/services/dice.client';
import clsx               from 'clsx';
import styles             from './RightPanel.module.css';

const TYPE_COLORS = {
  ooc:    'var(--text-secondary)',
  ic:     'var(--gold-default)',
  emote:  '#c4b5fd',
  whisper:'var(--color-info)',
  system: 'var(--text-muted)',
};

const QUICK_DICE = ['d4','d6','d8','d10','d12','d20','d100'];

const DICE_MODES = [
  { id: 'normal',     label: 'Normal',     bullet: '#60a5fa' },
  { id: 'ventaja',    label: 'Ventaja',    bullet: '#4ade80' },
  { id: 'desventaja', label: 'Desventaja', bullet: '#f87171' },
];

const formatTime = (iso) =>
  new Date(iso).toLocaleTimeString('es-AR', { hour:'2-digit', minute:'2-digit' });

// ══════════════════════════════════════════════════════════════
// DICE ROLL MESSAGE — card visual en el chat
// ══════════════════════════════════════════════════════════════
function DiceRollMessage({ msg }) {
  const [expanded, setExpanded] = useState(false);

  // Inferir modo desde la expresión
  const mode       = /kh\d/i.test(msg.expression ?? '') ? 'ventaja'
                   : /kl\d/i.test(msg.expression ?? '') ? 'desventaja'
                   : 'normal';
  const isVentaja   = mode === 'ventaja';
  const isDesventaja= mode === 'desventaja';
  const hasAdv      = isVentaja || isDesventaja;

  // Color del modo
  const modeColor = isVentaja ? '#4ade80' : isDesventaja ? '#f87171' : '#60a5fa';

  // rolls = todos los dados, kept = los que cuentan
  const allRolls = msg.rolls ?? [];
  const kept     = msg.kept  ?? allRolls;

  // Índices kept (manejo correcto de duplicados)
  const keptSet = (() => {
    const copy = [...kept];
    const s = new Set();
    allRolls.forEach((v, i) => {
      const ki = copy.indexOf(v);
      if (ki !== -1) { s.add(i); copy.splice(ki, 1); }
    });
    return s;
  })();

  const keptVals    = allRolls.filter((_, i) =>  keptSet.has(i));
  const droppedVals = allRolls.filter((_, i) => !keptSet.has(i));

  const bonus    = msg.bonus ?? 0;
  const bonusStr = bonus > 0 ? `+${bonus}` : bonus < 0 ? `${bonus}` : '';

  // Etiqueta legible
  const exprLabel = (msg.expression ?? '')
    .replace(/kh\d+/i, '— VENTAJA')
    .replace(/kl\d+/i, '— DESVENTAJA');

  const triangleChar = isVentaja ? '▲' : isDesventaja ? '▼' : null;

  return (
    <div className={styles.diceCard}>
      <div className={styles.diceCardUser}>{msg.senderName}</div>

      <div className={styles.diceCardBody}>
        <span className={styles.diceCardExpr}>{exprLabel}</span>

        <div className={styles.diceCardRolls}>
          {hasAdv ? (
            /* ── Ventaja / Desventaja ── */
            <>
              {/* Dado descartado — caja gris pequeña */}
              {droppedVals.map((v, i) => (
                <div key={i} className={styles.diceAltBox}>
                  <span className={styles.diceAltVal}>{v}</span>
                </div>
              ))}
              {/* Triángulo */}
              {triangleChar && (
                <span className={styles.diceTriangle} style={{ color: modeColor }}>
                  {triangleChar}
                </span>
              )}
              {/* Dado kept — caja grande destacada con color del modo */}
              {keptVals.map((v, i) => (
                <div key={i} className={styles.diceTotalBox} style={{
                  borderColor: modeColor,
                  boxShadow:   `0 0 10px ${modeColor}40`,
                }}>
                  <span className={styles.diceTotalVal} style={{ color: modeColor }}>{v}</span>
                </div>
              ))}
              {bonus !== 0 && <span className={styles.diceBonusChip}>{bonusStr}</span>}
            </>
          ) : (
            /* ── Normal: dados individuales sin total ── */
            <>
              {allRolls.map((v, i) => (
                <div key={i} className={styles.diceMainBox} style={{
                  borderColor: `${modeColor}55`,
                }}>
                  <span className={styles.diceMainVal} style={{ color: modeColor }}>{v}</span>
                </div>
              ))}
              {/* Total solo si hay bonus */}
              {bonus !== 0 && (
                <>
                  <span className={styles.diceBonusChip}>{bonusStr}</span>
                  <div className={styles.diceTotalBox} style={{ borderColor: `${modeColor}55` }}>
                    <span className={styles.diceTotalVal} style={{ color: modeColor }}>{msg.total}</span>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <button className={styles.diceDetails} onClick={() => setExpanded(v => !v)}>
        Detalles {expanded ? '▴' : '▾'}
      </button>

      {expanded && (
        <div className={styles.diceExpanded}>
          <div className={styles.diceExpandedRow}>
            <span className={styles.diceExpandedLabel}>Expresión</span>
            <span className={styles.diceExpandedVal}>{msg.expression}</span>
          </div>
          <div className={styles.diceExpandedRow}>
            <span className={styles.diceExpandedLabel}>Dados</span>
            <span className={styles.diceExpandedVal}>
              [{allRolls.map((v, i) => {
                const isK = keptSet.has(i);
                return (
                  <span key={i} style={{
                    color:          isK ? modeColor : '#555',
                    textDecoration: (!isK && hasAdv) ? 'line-through' : 'none',
                    opacity:        (!isK && hasAdv) ? 0.5 : 1,
                  }}>
                    {v}{i < allRolls.length - 1 ? ', ' : ''}
                  </span>
                );
              })}]
            </span>
          </div>
          {bonus !== 0 && (
            <div className={styles.diceExpandedRow}>
              <span className={styles.diceExpandedLabel}>Bonificador</span>
              <span className={styles.diceExpandedVal}>{bonusStr}</span>
            </div>
          )}
          <div className={styles.diceExpandedRow}>
            <span className={styles.diceExpandedLabel}>Total</span>
            <span className={styles.diceExpandedVal} style={{ color: modeColor, fontWeight: 700 }}>
              {msg.total}
            </span>
          </div>
          <div className={styles.diceExpandedRow}>
            <span className={styles.diceExpandedLabel}>Modo</span>
            <span className={styles.diceExpandedVal} style={{ color: modeColor }}>
              {isVentaja ? 'Ventaja' : isDesventaja ? 'Desventaja' : 'Normal'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}


// ══════════════════════════════════════════════════════════════
// DADOS TAB
// ══════════════════════════════════════════════════════════════

const MODE_RESULT_COLOR = {
  normal:     '#60a5fa',
  ventaja:    '#4ade80',
  desventaja: '#f87171',
};

// Infiere el modo desde la expresión generada
const inferMode = (expr) => {
  if (/kh\d/i.test(expr)) return 'ventaja';
  if (/kl\d/i.test(expr)) return 'desventaja';
  return 'normal';
};

function DadosTab({ campaignId }) {
  const messages = useChatStore(s => s.messages);
  const [rolls, setRolls] = useState({
    normal:     { cantidad: 1, dado: 'd20' },
    ventaja:    { cantidad: 1, dado: 'd20' },
    desventaja: { cantidad: 1, dado: 'd20' },
  });
  const [isPrivate, setIsPrivate] = useState(false);
  const [freeExpr, setFreeExpr]   = useState('');

  // El último resultado viene del socket via chat store (type='dice')
  // Así siempre coincide con lo que realmente tiró el backend
  const lastDiceMsg = [...messages].reverse().find(m => m.type === 'dice');
  const lastResult  = lastDiceMsg
    ? { ...lastDiceMsg, mode: inferMode(lastDiceMsg.expression ?? '') }
    : null;
  const resultColor = lastResult ? (MODE_RESULT_COLOR[lastResult.mode] ?? '#60a5fa') : '#60a5fa';

  const changeSpinner = (modeId, field, dir) => {
    setRolls(prev => {
      const cur = prev[modeId];
      if (field === 'cantidad') {
        return { ...prev, [modeId]: { ...cur, cantidad: Math.max(1, Math.min(20, cur.cantidad + dir)) } };
      }
      const i = QUICK_DICE.indexOf(cur.dado);
      const next = QUICK_DICE[Math.max(0, Math.min(QUICK_DICE.length - 1, i + dir))];
      return { ...prev, [modeId]: { ...cur, dado: next } };
    });
  };

  const tirar = (modeId) => {
    const { cantidad, dado } = rolls[modeId];
    const expr = buildExpression(cantidad, dado, modeId);
    emitDiceRoll(campaignId, expr, isPrivate);
    // Sin rollDice() local — el resultado viene del backend via dice:result → chat store
  };

  const tirarLibre = (e) => {
    e.preventDefault();
    const clean = freeExpr.trim();
    if (!clean) return;
    emitDiceRoll(campaignId, clean, isPrivate);
    setFreeExpr('');
  };

  return (
    <div className={styles.tabContent}>
      <div className={styles.dadosWrapper}>

        {/* Resultado local inmediato */}
        {lastResult && (
          <div className={styles.lastResult} style={{ borderColor: `${resultColor}40` }}>
            <span className={styles.lastResultExpr}>{lastResult.expression}</span>
            <span className={styles.lastResultTotal} style={{ color: resultColor }}>
              {lastResult.total}
            </span>
            <span className={styles.lastResultRolls}>
              [{(lastResult.rolls ?? []).map((r, i) => {
                const kept = lastResult.kept ?? lastResult.rolls;
                const isKept = kept.includes(r);
                return (
                  <span key={i} style={{
                    color: isKept ? resultColor : '#666',
                    textDecoration: !isKept ? 'line-through' : 'none',
                    opacity: !isKept ? 0.5 : 1,
                  }}>
                    {r}{i < lastResult.rolls.length - 1 ? ', ' : ''}
                  </span>
                );
              })}]
              {(lastResult.bonus ?? 0) !== 0 && (
                <span style={{ color: '#60a5fa' }}>
                  {lastResult.bonus > 0 ? ' +' : ' '}{lastResult.bonus}
                </span>
              )}
            </span>
          </div>
        )}

        {/* Filas por modo */}
        {DICE_MODES.map(mode => {
          const { cantidad, dado } = rolls[mode.id];
          const showCantidad = mode.id === 'normal';
          return (
            <div key={mode.id} className={styles.diceRow2}>
              {/* Bullet + nombre */}
              <div className={styles.diceRow2Left}>
                <span className={styles.diceBullet2} style={{ background: mode.bullet, boxShadow: `0 0 5px ${mode.bullet}80` }} />
                <span className={styles.diceModeName2}>{mode.label.toUpperCase()}</span>
              </div>

              {/* Controles */}
              <div className={styles.diceRow2Right}>
                {showCantidad && (
                  <div className={styles.spinner2}>
                    <button className={styles.spinBtn2} onClick={() => changeSpinner(mode.id,'cantidad',-1)} disabled={cantidad<=1}>−</button>
                    <span className={styles.spinVal2}>{cantidad}</span>
                    <button className={styles.spinBtn2} onClick={() => changeSpinner(mode.id,'cantidad',+1)} disabled={cantidad>=20}>+</button>
                  </div>
                )}
                <div className={styles.spinner2}>
                  <button className={styles.spinBtn2} onClick={() => changeSpinner(mode.id,'dado',-1)} disabled={QUICK_DICE.indexOf(dado)===0}>−</button>
                  <span className={styles.spinVal2}>{dado}</span>
                  <button className={styles.spinBtn2} onClick={() => changeSpinner(mode.id,'dado',+1)} disabled={QUICK_DICE.indexOf(dado)===QUICK_DICE.length-1}>+</button>
                </div>
                <button className={styles.rollBtn2} onClick={() => tirar(mode.id)} title="Tirar">
                  🎲
                </button>
              </div>
            </div>
          );
        })}

        {/* Divisor */}
        <div className={styles.dadosDivider} />

        {/* Tirada libre */}
        <form className={styles.freeRoll} onSubmit={tirarLibre}>
          <input
            className={styles.freeRollInput}
            value={freeExpr}
            onChange={e => setFreeExpr(e.target.value)}
            placeholder="Expresión libre: 2d6+3, 4d6kh3…"
          />
          <button type="submit" className={styles.freeRollBtn}>Tirar</button>
        </form>

        {/* Toggle privado */}
        <label className={styles.privateToggle}>
          <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} />
          <span>Tirada privada (solo GM)</span>
        </label>

      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// CHAT TAB
// ══════════════════════════════════════════════════════════════
function ChatTab({ campaignId }) {
  const { messages, hasMore } = useChatStore();
  const [input, setInput]     = useState('');
  const bottomRef             = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim()) return;
    emitChatMessage(campaignId, input.trim());
    setInput('');
  };

  const loadMore = () => {
    const oldest = messages[0];
    emitChatHistory(campaignId, 40, oldest?.createdAt);
  };

  return (
    <div className={styles.tabContent}>
      <div className={styles.messages}>
        {hasMore && (
          <button className={styles.loadMore} onClick={loadMore}>Cargar más…</button>
        )}
        {messages.map((msg, i) => {
          if (msg.type === 'dice') {
            return <DiceRollMessage key={msg.id ?? i} msg={msg} />;
          }
          return (
            <div key={msg.id ?? i} className={clsx(styles.msg, styles[`msg_${msg.type}`])}>
              <div className={styles.msgHeader}>
                <span className={styles.msgSender}>{msg.characterName ?? msg.senderName}</span>
                <span className={styles.msgTime}>{formatTime(msg.createdAt)}</span>
              </div>
              <span className={styles.msgContent} style={{ color: TYPE_COLORS[msg.type] }}>
                {msg.content}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form className={styles.inputArea} onSubmit={handleSend}>
        <input
          className={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Escribí un mensaje…"
        />
        <button type="submit" className={styles.sendBtn} title="Enviar">➤</button>
      </form>

      <div className={styles.chatQuick}>
        <button className={styles.quickBtn} title="Modo IC/OOC">/</button>
        <button className={styles.quickBtn} title="Emote">😊</button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// NOTAS CRUD
// ══════════════════════════════════════════════════════════════
function NotasTab() {
  const [notas, setNotas]     = useState([]);
  const [editing, setEditing] = useState(null); // null | 'new' | id
  const [form, setForm]       = useState({ titulo: '', contenido: '' });

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('vtt_notas');
      if (saved) setNotas(JSON.parse(saved));
    } catch {}
  }, []);

  const persist = (list) => {
    setNotas(list);
    try { sessionStorage.setItem('vtt_notas', JSON.stringify(list)); } catch {}
  };

  const openNew  = () => { setForm({ titulo: '', contenido: '' }); setEditing('new'); };
  const openEdit = (nota) => { setForm({ titulo: nota.titulo, contenido: nota.contenido }); setEditing(nota.id); };

  const handleSave = () => {
    if (!form.titulo.trim()) return;
    if (editing === 'new') {
      persist([{ id: Date.now().toString(), titulo: form.titulo.trim(), contenido: form.contenido }, ...notas]);
    } else {
      persist(notas.map(n => n.id === editing ? { ...n, titulo: form.titulo.trim(), contenido: form.contenido } : n));
    }
    setEditing(null);
  };

  const handleDelete = (id) => {
    if (!confirm('¿Eliminar esta nota?')) return;
    persist(notas.filter(n => n.id !== id));
    if (editing === id) setEditing(null);
  };

  if (editing !== null) {
    return (
      <div className={styles.tabContent}>
        <div className={styles.notasForm}>
          <div className={styles.notasFormHeader}>
            <span className={styles.notasFormTitle}>{editing === 'new' ? '➕ Nueva nota' : '✏ Editar nota'}</span>
            <button className={styles.notasFormCancel} onClick={() => setEditing(null)}>✕</button>
          </div>
          <input
            className={styles.notasTituloInput}
            value={form.titulo}
            onChange={e => setForm(f => ({ ...f, titulo: e.target.value }))}
            placeholder="Título…"
            autoFocus
          />
          <textarea
            className={styles.notasContenidoArea}
            value={form.contenido}
            onChange={e => setForm(f => ({ ...f, contenido: e.target.value }))}
            placeholder="Contenido de la nota…"
            rows={8}
          />
          <div className={styles.notasFormActions}>
            <button className={styles.notasCancelBtn} onClick={() => setEditing(null)}>Cancelar</button>
            <button className={styles.notasSaveBtn} onClick={handleSave} disabled={!form.titulo.trim()}>Guardar</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.tabContent}>
      <div className={styles.notasList}>
        <div className={styles.notasListHeader}>
          <span className={styles.notasListTitle}>Notas de sesión</span>
          <button className={styles.notasNewBtn} onClick={openNew}>+ Nueva</button>
        </div>
        {notas.length === 0 ? (
          <div className={styles.notasEmpty}>
            <span className={styles.notasEmptyIcon}>📝</span>
            <p>No hay notas aún.</p>
            <button className={styles.notasEmptyBtn} onClick={openNew}>Crear primera nota</button>
          </div>
        ) : (
          <div className={styles.notasCards}>
            {notas.map(nota => (
              <div key={nota.id} className={styles.notaCard}>
                <div className={styles.notaCardHeader}>
                  <span className={styles.notaCardTitulo}>{nota.titulo}</span>
                  <div className={styles.notaCardActions}>
                    <button className={styles.notaCardBtn} onClick={() => openEdit(nota)} title="Editar">✏</button>
                    <button className={clsx(styles.notaCardBtn, styles.notaCardBtnDanger)} onClick={() => handleDelete(nota.id)} title="Eliminar">🗑</button>
                  </div>
                </div>
                {nota.contenido && <p className={styles.notaCardContenido}>{nota.contenido}</p>}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════
// PANEL PRINCIPAL — tabs: Chat | Notas | 🎲
// ══════════════════════════════════════════════════════════════
const TABS = [
  { id: 'chat',  label: 'Chat',  icon: '💬' },
  { id: 'notas', label: 'Notas', icon: '📋' },
  { id: 'dados', label: '🎲',    icon: null  },  // tab de dados sin label extra
];

export function RightPanel({ campaignId, user, initialTab = 'chat', onTabChange }) {
  const [activeTab, setActiveTab] = useState(initialTab);
  useEffect(() => { setActiveTab(initialTab); }, [initialTab]);

  const handleTabChange = (id) => {
    setActiveTab(id);
    onTabChange?.(id);
  };

  return (
    <div className={styles.panel}>
      <div className={styles.tabs}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            className={clsx(styles.tab, activeTab === tab.id && styles.tabActive, tab.id === 'dados' && styles.tabDados)}
            onClick={() => handleTabChange(tab.id)}
            title={tab.id === 'dados' ? 'Dados' : undefined}
          >
            {tab.icon && <span className={styles.tabIcon}>{tab.icon}</span>}
            {tab.label && tab.id !== 'dados' && <span className={styles.tabLabel}>{tab.label}</span>}
            {tab.id === 'dados' && <span className={styles.tabDadosIcon}>🎲</span>}
          </button>
        ))}
      </div>

      {activeTab === 'chat'  && <ChatTab  campaignId={campaignId} user={user} />}
      {activeTab === 'notas' && <NotasTab />}
      {activeTab === 'dados' && <DadosTab campaignId={campaignId} />}
    </div>
  );
}
