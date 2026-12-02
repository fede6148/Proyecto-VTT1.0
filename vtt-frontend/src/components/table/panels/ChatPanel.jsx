
// ── src/components/table/ChatPanel.jsx ────────────────────────
import { useState, useRef, useEffect } from 'react';
import { useChatStore }    from '@/store/chat.store';
import { emitChatMessage, emitChatHistory } from '@/socket/emitters';
import clsx                from 'clsx';
import styles              from './ChatPanel.module.css';

const TYPE_LABELS = { ooc: 'OOC', ic: 'IC', emote: '*', whisper: '🤫', system: '⚙' };
const TYPE_COLORS = {
  ooc:    'var(--text-secondary)',
  ic:     'var(--gold-default)',
  emote:  'var(--purple-bright)',
  whisper:'var(--color-info)',
  system: 'var(--text-muted)',
};

export function ChatPanel({ campaignId }) {
  const { messages, hasMore } = useChatStore();
  const [input, setInput]     = useState('');
  const bottomRef             = useRef(null);
  const listRef               = useRef(null);

  // Auto-scroll al fondo cuando llegan mensajes nuevos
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

  const formatTime = (iso) =>
    new Date(iso).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className={styles.panel}>
      <div className={styles.header}>
        <span className={styles.title}>Chat</span>
        <span className={styles.hint}>/say IC · /me emote · /w susurro</span>
      </div>

      <div className={styles.messages} ref={listRef}>
        {hasMore && (
          <button className={styles.loadMore} onClick={loadMore}>
            Cargar más…
          </button>
        )}
        {messages.map((msg, i) => (
          <div key={msg.id ?? i} className={clsx(styles.msg, styles[`msg_${msg.type}`])}>
            <span className={styles.msgMeta}>
              <span className={styles.msgTime}>{formatTime(msg.createdAt)}</span>
              <span className={styles.msgType} style={{ color: TYPE_COLORS[msg.type] }}>
                [{TYPE_LABELS[msg.type] ?? msg.type}]
              </span>
              <span className={styles.msgSender}>
                {msg.characterName ?? msg.senderName}
              </span>
            </span>
            <span className={styles.msgContent}>{msg.content}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form className={styles.inputArea} onSubmit={handleSend}>
        <input
          className={styles.input}
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Escribí un mensaje… (/say /me)"
        />
        <button type="submit" className={styles.sendBtn}>➤</button>
      </form>
    </div>
  );
}

