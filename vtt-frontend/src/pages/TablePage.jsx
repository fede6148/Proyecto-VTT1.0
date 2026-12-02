// ── src/pages/TablePage.jsx ────────────────────────────────────
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';

import { campaignApi } from '@/api/campaign.api';
import { mapApi } from '@/api/map.api';

import { useAuthStore } from '@/store/auth.store';
import { useMapStore } from '@/store/map.store';
import { useChatStore } from '@/store/chat.store';
import { useInitiativeStore } from '@/store/initiative.store';
import { useUiStore } from '@/store/ui.store';
import { useCharacterStore } from '@/store/character.store';

import { connectSocket, joinCampaign, leaveCampaign, getSocket } from '@/socket/socket';
import {
  emitMapSync,
  emitChatHistory,
} from '@/socket/emitters';
import { useSockets } from '@/socket/useSocket';

import { invalidateLightCache } from '@/canvas/light.engine';
import { GameCanvas } from '@/canvas/GameCanvas';

import { Toolbar } from '@/components/table/topbar/Toolbar';
import { RightPanel } from '@/components/table/panels/RightPanel';
import { TokenSelectionActionBar } from '@/components/table/panels/TokenSelectionActionBar';
import { GMPanelToolbar } from '@/components/table/gm-panel/GMPanelToolbar';
import { ToastContainer } from '@/components/ui/Toast';

import styles from './TablePage.module.css';

export default function TablePage() {
  const { campaignId } = useParams();
  const navigate = useNavigate();

  const { user } = useAuthStore();
  const chatStore = useChatStore();
  const characterStore = useCharacterStore();

  const {
    addToast,
    initiativeOpen,
    toggleInitiative,
    setActiveTool,
    setCampaignMembers,
  } = useUiStore();

  const [campaign, setCampaign] = useState(null);
  const [loading, setLoading] = useState(true);
  const [maps, setMaps] = useState([]);
  const [isEditingMap, setIsEditingMap] = useState(false);
  const [rightPanelTab, setRightPanelTab] = useState('chat');
  const [gmPanelOpen, setGmPanelOpen] = useState(false);

  const isGM = campaign?.members?.some(
    (m) =>
      String(m.userId?._id ?? m.userId) === String(user?._id ?? user?.id) &&
      ['owner', 'gm'].includes(m.role)
  );

  const handleToggleEditMap = () => {
    setIsEditingMap((v) => {
      const next = !v;

      if (v) {
        setActiveTool('select');
      }

      useUiStore.getState().setIsEditingMap(next);

      return next;
    });
  };

  const handleCenterTokenSelection = (selectedTokens = []) => {
    const validTokens = (selectedTokens ?? []).filter(
      (token) => token && token.col !== undefined && token.row !== undefined
    );

    if (!validTokens.length) return;

    const avgCol = validTokens.reduce(
      (sum, token) => sum + Number(token.col ?? 0),
      0
    ) / validTokens.length;

    const avgRow = validTokens.reduce(
      (sum, token) => sum + Number(token.row ?? 0),
      0
    ) / validTokens.length;

    useUiStore.getState().requestCenterMapCell?.({
      col: avgCol,
      row: avgRow,
    });
  };

  useEffect(() => {
    if (!campaign) return;

    useUiStore.getState().setIsGM(Boolean(isGM));
  }, [campaign, isGM]);

  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      try {
        const { data } = await campaignApi.getOne(campaignId);

        if (cancelled) return;

        setCampaign(data.campaign);
        setCampaignMembers(data.campaign?.members ?? []);

        await characterStore.loadForCampaign(campaignId, { force: true });

        try {
          const mapsRes = await mapApi.list(campaignId);

          if (!cancelled) {
            setMaps(mapsRes.data?.maps ?? mapsRes.data ?? []);
          }
        } catch {
          /* noop */
        }

        const accessToken =
          useAuthStore.getState().accessToken ||
          localStorage.getItem('accessToken');

        if (!accessToken) {
          console.error('[TablePage] No hay accessToken para conectar socket');
          addToast('Error de conexión: iniciá sesión nuevamente', 'error');
          navigate(`/campaign/${campaignId}`);
          return;
        }

        connectSocket(accessToken);

        const socket = getSocket();

        if (!socket) {
          console.error('[TablePage] Socket no inicializado después de connectSocket');
          addToast('Error de conexión: iniciá sesión nuevamente', 'error');
          navigate(`/campaign/${campaignId}`);
          return;
        }

        await joinCampaign(campaignId);

        if (cancelled) return;

        socket.onAny((event, ...args) => {
          console.log('[WS IN]', event, args);
        });

        emitMapSync(campaignId);

        emitChatHistory(campaignId, 40);
      } catch (err) {
        console.error('[TablePage] Error al inicializar:', err);
        addToast('Error al cargar la mesa', 'error');
        navigate(`/campaign/${campaignId}`);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      leaveCampaign(campaignId);
      chatStore.clear();
      characterStore.clear();
      getSocket()?.offAny();
    };
  }, [campaignId]); // eslint-disable-line react-hooks/exhaustive-deps

  const getMap = () => useMapStore.getState();
  const getChat = () => useChatStore.getState();
  const getInit = () => useInitiativeStore.getState();
  const getUi = () => useUiStore.getState();

  useSockets({
    'map:state': (data) => getMap().initFromSync(data),

    'map:activated': async (data) => {
      getUi().addToast(`Mapa activado: ${data.name ?? 'nuevo mapa'}`, 'info');

      if (data._id) {
        getMap().setActiveMap(data);
      } else if (data.mapId) {
        try {
          const res = await mapApi.getOne(campaignId, data.mapId);
          getMap().setActiveMap(res.data.map);
        } catch {
          console.warn('[map:activated] No se pudo cargar el mapa:', data.mapId);
        }
      }

      emitMapSync(campaignId);
    },

    'map:updated': (data) => {
      const { activeMap } = getMap();

      if (!activeMap || String(activeMap._id) !== String(data.mapId)) return;

      getMap().setActiveMap({
        ...activeMap,
        ...(data.cols !== undefined && { cols: data.cols }),
        ...(data.rows !== undefined && { rows: data.rows }),
        ...(data.cellSize !== undefined && { cellSize: data.cellSize }),
        ...(data.imageOffsetX !== undefined && { imageOffsetX: data.imageOffsetX }),
        ...(data.imageOffsetY !== undefined && { imageOffsetY: data.imageOffsetY }),
        ...(data.settings !== undefined && { settings: data.settings }),
      });
    },

    'wall:added': ({ mapId, wall }) => {
      invalidateLightCache();

      const { activeMap } = getMap();

      if (!activeMap) return;
      if (mapId && String(mapId) !== String(activeMap._id)) return;

      getMap().setActiveMap({
        ...activeMap,
        walls: [
          ...(activeMap.walls ?? []).filter((w) => w.id !== wall.id),
          wall,
        ],
      });
    },

    'wall:deleted': ({ mapId, wallId }) => {
      invalidateLightCache();

      const { activeMap } = getMap();

      if (!activeMap) return;
      if (mapId && String(mapId) !== String(activeMap._id)) return;

      getMap().setActiveMap({
        ...activeMap,
        walls: (activeMap.walls ?? []).filter((w) => w.id !== wallId),
        openings: (activeMap.openings ?? []).filter((o) => o.wallId !== wallId),
      });
    },

    'opening:added': ({ mapId, opening }) => {
      const { activeMap } = getMap();

      if (!activeMap) return;
      if (mapId && String(mapId) !== String(activeMap._id)) return;

      getMap().setActiveMap({
        ...activeMap,
        openings: [
          ...(activeMap.openings ?? []).filter((o) => o.id !== opening.id),
          opening,
        ],
      });
    },

    'opening:updated': ({ mapId, opening }) => {
      const { activeMap } = getMap();

      if (!activeMap) return;
      if (mapId && String(mapId) !== String(activeMap._id)) return;

      getMap().setActiveMap({
        ...activeMap,
        openings: (activeMap.openings ?? []).map((o) =>
          o.id === opening.id ? { ...o, ...opening } : o
        ),
      });
    },

    'opening:deleted': ({ mapId, openingId }) => {
      const { activeMap } = getMap();

      if (!activeMap) return;
      if (mapId && String(mapId) !== String(activeMap._id)) return;

      getMap().setActiveMap({
        ...activeMap,
        openings: (activeMap.openings ?? []).filter((o) => o.id !== openingId),
      });
    },

    'opening:toggled': ({ mapId, openingId, open }) => {
      const { activeMap } = getMap();

      if (!activeMap?.openings) return;
      if (mapId && String(mapId) !== String(activeMap._id)) return;

      getMap().setActiveMap({
        ...activeMap,
        openings: activeMap.openings.map((o) =>
          o.id === openingId ? { ...o, open } : o
        ),
      });
    },

    'light:added': ({ light }) => {
      const { activeMap } = getMap();

      if (!activeMap) return;

      const exists = (activeMap.lights ?? []).find((l) => l.id === light.id);

      getMap().setActiveMap({
        ...activeMap,
        lights: exists
          ? (activeMap.lights ?? []).map((l) =>
              l.id === light.id ? { ...l, ...light } : l
            )
          : [...(activeMap.lights ?? []), light],
      });
    },

    'light:deleted': ({ lightId }) => {
      const { activeMap } = getMap();

      if (!activeMap) return;

      getMap().setActiveMap({
        ...activeMap,
        lights: (activeMap.lights ?? []).filter((l) => l.id !== lightId),
      });
    },

    'light:updated': ({ lightId, changes }) => {
      const { activeMap } = getMap();

      if (!activeMap) return;

      getMap().setActiveMap({
        ...activeMap,
        lights: (activeMap.lights ?? []).map((l) =>
          l.id === lightId ? { ...l, ...changes } : l
        ),
      });
    },

    'fog:patch': (data) => getMap().applyFogPatch(data),

    'scene:fog:update': (data) => {
      console.log('[FRONT scene:fog:update]', {
        mapId: data?.mapId,
        cols: data?.cols,
        rows: data?.rows,
        gridLength: data?.grid?.length,
        changedLength: data?.changed?.length,
        sample: data?.grid?.slice?.(0, 30),
      });

      getMap().applyFogPatch(data);
    },

    'fog:reset': (data) => {
      const { activeMap, fogCols, fogRows } = getMap();

      if (
        data?.mapId &&
        activeMap?._id &&
        String(data.mapId) !== String(activeMap._id)
      ) {
        return;
      }

      getMap().applyFogPatch({
        mapId: data?.mapId,
        grid: data?.grid ?? new Array(fogCols * fogRows).fill(0),
        cols: data?.cols,
        rows: data?.rows,
      });
    },
    
    'token:list:update': ({ mapId, tokens }) => {
      const { activeMap } = getMap();

      if (!activeMap?._id) return;
      if (mapId && String(mapId) !== String(activeMap._id)) return;

      getMap().setTokens?.(tokens);
    },

    'token:created': (token) => {
      getMap().addToken(token);
      getMap().normalizeTokenSelection?.();
    },

    'token:deleted': ({ tokenId, mapId }) => {
      const { activeMap } = getMap();

      if (!mapId || !activeMap?._id || String(mapId) === String(activeMap._id)) {
        getMap().removeToken(tokenId);
        getMap().normalizeTokenSelection?.();
      }
    },

    'token:moved': ({ tokenId, col, row, mapId }) => {
      getMap().moveToken(tokenId, col, row, mapId);
      getMap().normalizeTokenSelection?.();
    },

    'token:move:rejected': ({
      tokenId,
      col,
      row,
    }) => {
      console.warn('[TOKEN COLLISION]', {
        tokenId,
        col,
        row,
      });

      getMap().moveToken(
        tokenId,
        col,
        row
      );

      getUi().addToast(
        'La celda está ocupada',
        'warning'
      );
    },

    'token:transferred': ({ token, tokenId, mapId, col, row }) => {
      getMap().transferToken({
        token,
        tokenId,
        mapId,
        col,
        row,
      });
      getMap().normalizeTokenSelection?.();
    },

    'party:transferred': ({ tokens }) => {
      (tokens ?? []).forEach(({ token }) => {
        getMap().upsertTokenForCurrentMap(token);
      });
    },

    'token:updated': (token) => getMap().updateToken(token),

    'token:hp': ({ tokenId, hp }) => {
      getMap().updateTokenHp(tokenId, hp);
    },

    'effect:condition:updated': ({ tokenId, conditions }) => {
      getMap().updateConditions(tokenId, conditions);
    },

    'chat:message': (msg) => getChat().addMessage(msg),

    'chat:whisper': (msg) => {
      getChat().addMessage({
        ...msg,
        type: 'whisper',
      });
    },

    'chat:history': ({ messages, hasMore }) => {
      getChat().setHistory(messages, hasMore);
    },

    'chat:deleted': ({ messageId }) => {
      getChat().deleteMessage(messageId);
    },

    'initiative:state': (state) => getInit().setState(state),

    'initiative:turn': ({ combatant }) => {
      getUi().addToast(`⚔ Turno de ${combatant.name}`, 'info');
    },

    'initiative:ended': () => getInit().endCombat(),

    'dice:result': (result) => {
      getChat().addMessage({
        id: `dice_${Date.now()}_${Math.random()}`,
        type: 'dice',
        senderName: result.user,
        createdAt: new Date().toISOString(),
        expression: result.expression,
        total: result.total,
        rolls: result.rolls,
        kept: result.kept ?? null,
        bonus: result.bonus ?? 0,
        mode: result.mode ?? 'normal',
      });
    },

    'effect:ping': ({ username }) => {
      getUi().addToast(`📍 ${username} señaló el mapa`, 'info', 2000);
    },

    'vtt:error': (err) => {
      getUi().addToast(err.msg ?? 'Error', 'error');
    },
  });

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} />
        <p>Cargando mesa…</p>
      </div>
    );
  }

  return (
    <div className={styles.table}>
      <header className={styles.topbar}>
        <button
          className={styles.back}
          onClick={() => navigate(`/campaign/${campaignId}`)}
        >
          ← {campaign?.name}
        </button>

        <Toolbar
          campaignId={campaignId}
          isGM={isGM}
          initiativeOpen={initiativeOpen}
          onToggleInitiative={toggleInitiative}
          onToggleGmPanel={() => setGmPanelOpen(v => !v)}
          maps={maps}
        />
      </header>

      <div className={styles.main}>
<div className={styles.canvasArea}>
          <GMPanelToolbar
            isGM={isGM}
            campaignId={campaignId}
            isEditingMap={isEditingMap}
            onToggleEditMap={handleToggleEditMap}
          />
          <GameCanvas campaignId={campaignId} isGM={isGM} />

          <TokenSelectionActionBar
            campaignId={campaignId}
            isGM={isGM}
            onCenterSelection={handleCenterTokenSelection}
          />
        </div>

        <aside className={styles.rightPanel}>
          <RightPanel
            campaignId={campaignId}
            user={user}
            initialTab={rightPanelTab}
            onTabChange={setRightPanelTab}
          />
        </aside>
      </div>

      <ToastContainer />
    </div>
  );
}