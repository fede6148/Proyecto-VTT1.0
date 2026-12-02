# VTT Personal — Resumen del Proyecto

> Usá este documento al inicio de un nuevo chat para dar contexto completo del proyecto.

---

## ¿Qué es?

Un **Virtual Tabletop (VTT)** para juegos de rol, similar a Roll20. Permite al GM gestionar mapas, tokens y fog of war en tiempo real mientras los jugadores participan desde sus navegadores. Stack 100% propio, sin dependencias de terceros para el juego.

---

## Stack tecnológico

### Frontend (`vtt-frontend`)
| Tecnología | Versión | Uso |
|---|---|---|
| React | 19 | UI |
| React Router | 7 | Navegación |
| Zustand | 5 | Estado global |
| Socket.IO client | 4.8 | WebSocket tiempo real |
| Axios | 1.16 | HTTP al backend |
| Vite | 5 | Build tool |
| Canvas API nativo | — | Render del mapa |

### Backend
- Corre en `localhost:3001`
- REST API bajo `/api/`
- WebSocket con Socket.IO
- Autenticación por JWT (accessToken + refreshToken en localStorage)

### Variables de entorno (frontend)
```
VITE_API_URL=http://localhost:3001/api
VITE_WS_URL=http://localhost:3001
```

---

## Estructura de carpetas (frontend)

```
src/
├── api/
│   ├── client.js           # Instancia axios con interceptor de token
│   ├── auth.api.js         # login, register, me, logout
│   ├── campaign.api.js     # CRUD campañas, mapas, assets, personajes
│   ├── map.api.js          # CRUD mapas (redundante con campaign.api, ambos existen)
│   └── asset.api.js        # Upload/list/delete assets
├── canvas/
│   ├── GameCanvas.jsx      # Canvas principal del mapa (render loop, mouse, drag&drop)
│   ├── renderer.js         # Función renderFrame() — dibuja grid, fog, tokens, imagen
│   └── camera.js           # Estado de cámara { x, y, zoom }
├── components/
│   ├── table/
│   │   ├── Toolbar.jsx         # Herramientas + botones Assets/Mapas
│   │   ├── AssetPanel.jsx      # Modal gestión de assets (upload, lista, eliminar)
│   │   ├── MapManagerPanel.jsx # Panel gestión de mapas (crear, activar, eliminar)
│   │   ├── TokenPanel.jsx      # Modal crear token + panel info token seleccionado
│   │   ├── ChatPanel.jsx       # Chat de la sesión
│   │   ├── InitiativeTracker.jsx
│   │   └── DiceRoller.jsx
│   └── ui/
│       ├── Modal.jsx, Button.jsx, Input.jsx, Avatar.jsx, Toast.jsx
├── pages/
│   ├── DashboardPage.jsx   # Lista de campañas del usuario
│   ├── CampaignPage.jsx    # Detalle campaña (miembros, mapas, código de invitación)
│   └── TablePage.jsx       # Mesa de juego — orquesta todo
├── socket/
│   ├── socket.js           # Singleton Socket.IO (connectSocket, joinCampaign, etc.)
│   ├── emitters.js         # Funciones para emitir eventos al servidor
│   └── useSocket.js        # Hooks useSocket / useSockets
└── store/
    ├── auth.store.js       # user, accessToken, login/logout/loadMe
    ├── map.store.js        # activeMap, tokens, fogGrid, selectedTokenId
    ├── chat.store.js       # messages, history
    ├── initiative.store.js # combatants, currentTurn
    └── ui.store.js         # activeTool, chatOpen, initiativeOpen, toasts
```

---

## Flujo de autenticación

1. `App.jsx` llama `loadMe()` al iniciar
2. `loadMe()` lee `accessToken` de localStorage → llama `GET /api/auth/me`
3. Si el token es válido → `set({ user })` → `connectSocket(token)`
4. Si falla 401 → `logout()` (limpia localStorage y socket)
5. En login/register → guarda tokens en localStorage → `connectSocket(token)`

**El socket se conecta siempre DESPUÉS de validar el token.**

---

## Flujo de inicialización de la mesa (TablePage)

```
1. GET /api/campaigns/:id          → datos de campaña (HTTP)
2. getSocket() → verificar que exista (si no, redirigir)
3. await joinCampaign(campaignId)  → emit 'join:campaign' + esperar ACK del server
4. emitMapSync(campaignId)         → emit 'map:sync' → server responde con 'map:state'
5. emitChatHistory(campaignId, 40) → emit 'chat:history'
```

**Importante:** `emitMapSync` y `emitChatHistory` se llaman DESPUÉS de que `joinCampaign` resuelve (awaited), para garantizar que el socket ya está en la sala.

---

## Socket — eventos

### Cliente → Servidor
| Evento | Payload | Descripción |
|---|---|---|
| `join:campaign` | campaignId | Entrar a la sala (espera ACK) |
| `leave:campaign` | campaignId | Salir de la sala |
| `map:sync` | { campaignId } | Pedir estado del mapa activo |
| `token:create` | { campaignId, ...tokenData } | Crear token |
| `token:move` | { campaignId, tokenId, col, row } | Mover token |
| `token:delete` | { campaignId, tokenId } | Eliminar token |
| `token:update` | { campaignId, tokenId, ...data } | Actualizar token |
| `token:hp` | { campaignId, tokenId, current, temp } | Cambiar HP |
| `fog:reveal` | { campaignId, area } | Revelar zona del fog |
| `fog:reset` | { campaignId } | Ocultar todo el fog |
| `chat:message` | { campaignId, content, characterName } | Enviar mensaje |
| `chat:whisper` | { campaignId, recipientId, recipientName, content } | Susurro |
| `chat:history` | { campaignId, limit, before } | Pedir historial |
| `chat:delete` | { campaignId, messageId } | Borrar mensaje |
| `dice:roll` | { campaignId, expression, isPrivate } | Tirar dados |
| `initiative:start/next/end/add/remove/set/sync` | varies | Iniciativa |
| `effect:ping` | { campaignId, col, row } | Señalar en el mapa |
| `effect:condition:add/remove` | { campaignId, tokenId, condition } | Condiciones |
| `effect:audio:play/stop` | varies | Audio ambiental |

### Servidor → Cliente
| Evento | Descripción |
|---|---|
| `map:state` | Estado completo: `{ map, fog: { grid, cols, rows }, tokens[] }` |
| `map:activated` | Nuevo mapa activo: `{ _id, name }` o `{ mapId }` |
| `fog:patch` | Patch parcial: `{ grid }` |
| `fog:reset` | Resetear todo el fog |
| `token:created/deleted/moved/updated/hp` | Cambios de tokens |
| `effect:condition:updated` | `{ tokenId, conditions }` |
| `chat:message/whisper/history/deleted` | Chat |
| `initiative:state/turn/ended` | Iniciativa |
| `dice:result` | `{ user, expression, total }` |
| `effect:ping` | `{ username }` |
| `vtt:error` | `{ msg }` |

---

## Canvas (GameCanvas.jsx + renderer.js)

- **Render loop:** `requestAnimationFrame` continuo, lee estado de `useMapStore.getState()` directamente (sin re-renders de React)
- **Cámara:** `{ x, y, zoom }` — pan con click medio o click izquierdo en herramienta `select`, zoom con rueda
- **CELL_SIZE:** 64px base (se escala con zoom)
- **Fog of war:** array `fogGrid[]` de 0/1/2 (0=oculto, 1=visible, 2=revelado permanente)
- **Tokens:** dict `{ [tokenId]: { col, row, imageUrl, name, hp, conditions } }`
- **Fondo del mapa:** drag & drop de imagen sobre el canvas → sube como asset tipo `map` → `PATCH /maps/:id` con `{ imageUrl }`
- **Crear token:** click derecho en celda (solo GM) → `CreateTokenModal`
- **Mover token:** drag del token → `emitTokenMove` al soltar

### Herramientas (activeTool en ui.store)
| Tool ID | Descripción | GM only |
|---|---|---|
| `select` | Seleccionar/mover tokens, pan | No |
| `ping` | Señalar en el mapa | No |
| `measure` | Medir distancias | No |
| `fog:reveal` | Revelar celdas de fog | Sí |
| `fog:hide` | Ocultar celdas de fog | Sí |

---

## API REST — Endpoints principales

Base URL: `http://localhost:3001/api`

### Auth
```
POST /auth/login
POST /auth/register
GET  /auth/me
POST /auth/logout
```

### Campañas
```
GET    /campaigns
GET    /campaigns/:id
POST   /campaigns
PATCH  /campaigns/:id
POST   /campaigns/join              body: { inviteCode }
DELETE /campaigns/:id/members/:userId
POST   /campaigns/:id/invite/regenerate
POST   /campaigns/:id/archive
POST   /campaigns/:id/sessions
```

### Mapas
```
GET    /campaigns/:id/maps
GET    /campaigns/:id/maps/:mapId
POST   /campaigns/:id/maps          body: { name, cols, rows }
PATCH  /campaigns/:id/maps/:mapId   body: { name?, cols?, rows?, imageUrl? }
DELETE /campaigns/:id/maps/:mapId
POST   /campaigns/:id/maps/:mapId/activate
PATCH  /campaigns/:id/maps/:mapId/obstacles
```

### Assets
```
GET    /campaigns/:id/assets?type=token|map|audio|other
POST   /campaigns/:id/assets        multipart: { file, type }
DELETE /campaigns/:id/assets/:assetId
```

### Personajes
```
GET    /campaigns/:id/characters
GET    /campaigns/:id/characters/:charId
POST   /campaigns/:id/characters
PATCH  /campaigns/:id/characters/:charId
DELETE /campaigns/:id/characters/:charId
```

---

## Modelos de datos relevantes

### Map
```js
{
  _id:        string,
  name:       string,
  cols:       number,
  rows:       number,
  imageUrl:   string | null,   // fondo del mapa (campo en backend)
  isActive:   boolean,
}
```

### Token
```js
{
  _id:        string,
  col:        number,
  row:        number,
  name:       string,
  imageUrl:   string | null,
  hp:         { current, max, temp },
  conditions: string[],
  size:       number,          // en celdas
}
```

### Campaign member
```js
{
  userId:   string | { _id, username },
  username: string,
  role:     'owner' | 'gm' | 'player',
}
```

---

## Bugs conocidos y fixes aplicados (sesión anterior)

### 1. Socket no conectaba al cargar la mesa
**Causa:** `connectSocket()` tenía guarda `if (socket?.connected) return` que no cubría el estado "existe pero desconectado", no recreaba el socket.

### 2. `joinCampaign` no retornaba Promise en versión nueva
**Causa:** La versión "nueva" de `socket.js` (en raíz) tenía `joinCampaign` como fire-and-forget. `TablePage` hacía `await joinCampaign()` que resolvía inmediatamente, y `emitMapSync` se disparaba antes de que el servidor confirmara el join → servidor ignoraba el evento porque el socket no estaba en la room.

### 3. `emitMapSync`/`emitChatHistory` se descartaban silenciosamente
**Causa:** La versión nueva de `emitters.js` descartaba emits si `!s?.connected`. La versión corregida encola y espera el próximo `connect` con timeout.

### 4. Listeners no se re-registraban tras reconexión
**Causa:** `useSocket.js` versión simple no re-registraba handlers en el evento `connect`. Fog/tokens/chat dejaban de recibir eventos tras una desconexión.

### 5. `connectSocket` se llamaba con token inválido
**Causa:** En `loadMe()`, si `authApi.me()` fallaba con 401, de todas formas se llamaba `connectSocket` con el token vencido → `[WS] Error: Unauthorized`.

### 6. Dos versiones de cada archivo de socket
**Archivos afectados:** `socket.js`, `emitters.js`, `useSocket.js`
**Ubicaciones:** `src/socket/` (versión nueva/rota) y `src/socket/handlers/` (versión vieja/parcialmente funcional)
**Fix:** Unificar en `src/socket/` con la versión robusta. Los de `handlers/` pueden eliminarse.

---

## Archivos corregidos en sesión anterior

| Archivo corregido | Destino en el proyecto |
|---|---|
| `socket.js` | `src/socket/socket.js` |
| `emitters.js` | `src/socket/emitters.js` |
| `useSocket.js` | `src/socket/useSocket.js` |
| `auth.store.js` | `src/store/auth.store.js` |
| `TablePage.jsx` | `src/pages/TablePage.jsx` |

---

## Problemas pendientes (reportados pero no resueltos aún)

1. **Fog of war no funciona** — probablemente consecuencia del bug de socket (fix aplicado, pendiente verificar)
2. **Creación de tokens no funciona** — ídem
3. **Edición del mapa desde el canvas:**
   - Acomodar la grilla al tamaño de la imagen
   - Mantener proporciones de la imagen
   - Dibujar sobre el mapa (herramientas de fog)

Estos tres puntos del canvas pueden requerir cambios en `renderer.js` y/o `GameCanvas.jsx` que no fueron vistos aún.

---

## Notas importantes para continuar

- `vite.config.js` tiene `hmr: false` — el HMR está desactivado deliberadamente
- El proxy de Vite está comentado — frontend y backend corren en puertos separados sin proxy (`VITE_API_URL` y `VITE_WS_URL` en `.env`)
- `map.api.js` y `campaign.api.js` tienen endpoints de mapas duplicados — ambos apuntan a las mismas rutas, no hay conflicto funcional pero conviene unificar
- El campo de imagen de fondo del mapa en el backend se llama `imageUrl` (no `backgroundUrl` como aparece en `MapManagerPanel.jsx` — ese badge `map.backgroundUrl` nunca se muestra)
