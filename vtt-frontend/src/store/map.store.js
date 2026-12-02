// ── src/store/map.store.js ─────────────────────────────────────
import { create } from 'zustand';
import { useAuthStore } from './auth.store';

const sameId = (a, b) => String(a ?? '') === String(b ?? '');

const tokensArrayToMap = (tokens = []) => {
  const tokenMap = {};

  (tokens ?? []).forEach((token) => {
    if (token?._id) {
      tokenMap[String(token._id)] = token;
    }
  });

  return tokenMap;
};

const normalizeSelectionState = ({
  tokens = {},
  selectedTokenId = null,
  selectedTokenIds = [],
} = {}) => {
  const tokenMap = tokens ?? {};

  const ids = [
    ...new Set(
      [
        ...(selectedTokenIds ?? []),
        selectedTokenId,
      ]
        .map(id => String(id ?? ''))
        .filter(id => id && Boolean(tokenMap[id]))
    ),
  ];

  return {
    selectedTokenIds: ids,
    selectedTokenId: ids[0] ?? null,
  };
};

export const useMapStore = create((set, get) => ({
  activeMap:       null,
  tokens:          {},
  fogGrid:         [],
  fogCols:         0,
  fogRows:         0,
  selectedTokenId: null,
  selectedTokenIds: [],

  setActiveMap: (map) => set((s) => {
    const sameMap = sameId(s.activeMap?._id, map?._id);
    const tokens = sameMap ? s.tokens : {};
    const selection = sameMap
      ? normalizeSelectionState({
          tokens,
          selectedTokenId: s.selectedTokenId,
          selectedTokenIds: s.selectedTokenIds,
        })
      : {
          selectedTokenId: null,
          selectedTokenIds: [],
        };

    return {
      activeMap: map,
      tokens,
      fogGrid: sameMap ? s.fogGrid : [],
      fogCols: sameMap ? s.fogCols : 0,
      fogRows: sameMap ? s.fogRows : 0,
      ...selection,
    };
  }),

  setTokens: (tokens = []) => {
    const activeMapId = get().activeMap?._id;

    const filteredTokens = (tokens ?? []).filter((token) => {
      if (!activeMapId || !token?.mapId) return true;
      return sameId(token.mapId, activeMapId);
    });

    set((s) => {
      const nextTokens = tokensArrayToMap(filteredTokens);

      const selection = normalizeSelectionState({
        tokens: nextTokens,
        selectedTokenId: s.selectedTokenId,
        selectedTokenIds: s.selectedTokenIds,
      });

      return {
        tokens: nextTokens,
        ...selection,
      };
    });
  },

  initFromSync: ({ map, fog, tokens }) => {
    const activeMap = map ?? get().activeMap;
    const activeMapId = activeMap?._id;

    const filteredTokens = (tokens ?? []).filter((token) => {
      if (!activeMapId || !token?.mapId) return true;
      return sameId(token.mapId, activeMapId);
    });

    set({
      activeMap,
      tokens: tokensArrayToMap(filteredTokens),
      fogGrid: fog?.grid ?? [],
      fogCols: fog?.cols ?? 0,
      fogRows: fog?.rows ?? 0,
      selectedTokenId: null,
      selectedTokenIds: [],
    });
  },

  applyFogPatch: ({ mapId, changed, values, grid, cols, rows }) => {
    const activeMap = get().activeMap;

    if (mapId && activeMap?._id && !sameId(mapId, activeMap._id)) {
      return;
    }

    if (Array.isArray(grid)) {
      set({
        fogGrid: grid,
        ...(cols !== undefined && { fogCols: cols }),
        ...(rows !== undefined && { fogRows: rows }),
      });
      return;
    }

    if (changed?.length > 0) {
      const next = [...get().fogGrid];

      changed.forEach((i, pos) => {
        next[i] = values?.[pos] ?? next[i];
      });

      set({ fogGrid: next });
    }
  },

  addToken: (token) => {
    const activeMapId = get().activeMap?._id;
    if (activeMapId && token.mapId && !sameId(token.mapId, activeMapId)) return;

    set((s) => ({
      tokens: {
        ...s.tokens,
        [String(token._id)]: token,
      },
    }));
  },

  upsertTokenForCurrentMap: (token) => {
    if (!token?._id) return;

    const activeMapId = get().activeMap?._id;

    if (activeMapId && token.mapId && !sameId(token.mapId, activeMapId)) {
      get().removeToken(token._id);
      return;
    }

    set((s) => {
      const nextTokens = {
        ...s.tokens,
        [String(token._id)]: {
          ...s.tokens[String(token._id)],
          ...token,
        },
      };

      return {
        tokens: nextTokens,
        ...normalizeSelectionState({
          tokens: nextTokens,
          selectedTokenId: s.selectedTokenId,
          selectedTokenIds: s.selectedTokenIds,
        }),
      };
    });
  },

  removeToken: (id) => set((s) => {
    const tokenId = String(id);
    const next = { ...s.tokens };

    delete next[tokenId];

    return {
      tokens: next,
      ...normalizeSelectionState({
        tokens: next,
        selectedTokenId: s.selectedTokenId,
        selectedTokenIds: (s.selectedTokenIds ?? []).filter(id => String(id) !== tokenId),
      }),
    };
  }),

  moveToken: (id, col, row, mapId = null) => set((s) => {
    const tokenId = String(id);

    if (mapId && s.activeMap?._id && !sameId(mapId, s.activeMap._id)) {
      const next = { ...s.tokens };
      delete next[tokenId];

      return {
        tokens: next,
        ...normalizeSelectionState({
          tokens: next,
          selectedTokenId: s.selectedTokenId,
          selectedTokenIds: s.selectedTokenIds,
        }),
      };
    }

    if (!s.tokens[tokenId]) return {};

    return {
      tokens: {
        ...s.tokens,
        [tokenId]: {
          ...s.tokens[tokenId],
          col,
          row,
          ...(mapId && { mapId }),
        },
      },
    };
  }),

  updateToken: (token) => {
    if (!token?._id) return;
    get().upsertTokenForCurrentMap(token);
  },

  transferToken: ({ token, tokenId, mapId, col, row }) => {
    if (token) {
      get().upsertTokenForCurrentMap(token);
      return;
    }

    if (tokenId) {
      get().moveToken(tokenId, col, row, mapId);
    }
  },

  updateTokenHp: (tokenId, hp) => set((s) => {
    const id = String(tokenId);

    if (!s.tokens[id]) return {};

    return {
      tokens: {
        ...s.tokens,
        [id]: {
          ...s.tokens[id],
          hp,
        },
      },
    };
  }),

  updateConditions: (tokenId, conditions) => set((s) => {
    const id = String(tokenId);

    if (!s.tokens[id]) return {};

    return {
      tokens: {
        ...s.tokens,
        [id]: {
          ...s.tokens[id],
          conditions,
        },
      },
    };
  }),

  selectToken: (id) => {
    const tokenId = id ? String(id) : null;
    const tokens = get().tokens ?? {};

    if (!tokenId || !tokens[tokenId]) {
      set({
        selectedTokenId: null,
        selectedTokenIds: [],
      });
      return;
    }

    set({
      selectedTokenId: tokenId,
      selectedTokenIds: [tokenId],
    });
  },

  toggleTokenSelection: (id) => {
    const tokenId = id ? String(id) : null;
    if (!tokenId) return;

    set((s) => {
      if (!s.tokens?.[tokenId]) return {};

      const current = (s.selectedTokenIds ?? [])
        .map(String)
        .filter(id => Boolean(s.tokens?.[id]));

      const exists = current.includes(tokenId);

      const selectedTokenIds = exists
        ? current.filter(item => item !== tokenId)
        : [...current, tokenId];

      return {
        ...normalizeSelectionState({
          tokens: s.tokens,
          selectedTokenId: exists
            ? selectedTokenIds[0] ?? null
            : tokenId,
          selectedTokenIds,
        }),
      };
    });
  },

  selectManyTokens: (ids = []) => {
    set((s) => {
      const selectedTokenIds = [
        ...new Set(
          (ids ?? [])
            .map(id => String(id ?? ''))
            .filter(id => id && Boolean(s.tokens?.[id]))
        ),
      ];

      return normalizeSelectionState({
        tokens: s.tokens,
        selectedTokenId: selectedTokenIds[0] ?? null,
        selectedTokenIds,
      });
    });
  },

  addManyTokensToSelection: (ids = []) => set((s) => {
    const selectedTokenIds = [
      ...new Set([
        ...(s.selectedTokenIds ?? []).map(String),
        ...(ids ?? [])
          .map(id => String(id ?? '')),
      ]),
    ].filter(id => id && Boolean(s.tokens?.[id]));

    return normalizeSelectionState({
      tokens: s.tokens,
      selectedTokenId: s.selectedTokenId,
      selectedTokenIds,
    });
  }),

  clearTokenSelection: () => set({
    selectedTokenId: null,
    selectedTokenIds: [],
  }),

  isTokenSelected: (id) => {
    const tokenId = String(id ?? '');
    if (!tokenId) return false;

    const { selectedTokenIds, selectedTokenId } = get();

    return (
      String(selectedTokenId ?? '') === tokenId ||
      (selectedTokenIds ?? []).map(String).includes(tokenId)
    );
  },

  normalizeTokenSelection: () => set((s) =>
    normalizeSelectionState({
      tokens: s.tokens,
      selectedTokenId: s.selectedTokenId,
      selectedTokenIds: s.selectedTokenIds,
    })
  ),

  deselectToken: () => get().clearTokenSelection(),
}));

export const selectMyTokens = (state) => {
  const user = useAuthStore.getState().user;

  if (!user) return [];

  const userId = String(user._id || user.id || '');

  return Object.values(state.tokens || {}).filter((token) => {
    return String(token.ownerId || '') === userId;
  });
};