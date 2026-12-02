
// ── src/store/chat.store.js ────────────────────────────────────
import { create } from 'zustand';

export const useChatStore = create((set) => ({
  messages:  [],
  hasMore:   true,
  isLoading: false,

  addMessage:   (msg)  => set((s) => ({ messages: [...s.messages, msg] })),
  setHistory:   (msgs, hasMore) => set((s) => ({
    messages: [...msgs, ...s.messages],
    hasMore,
  })),
  deleteMessage: (id)  => set((s) => ({
    messages: s.messages.filter(m => m.id !== id),
  })),
  clear: () => set({ messages: [], hasMore: true }),
}));
