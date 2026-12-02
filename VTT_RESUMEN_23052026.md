# VTT Personal — Resumen de proyecto al 23/05/2026 (v3)

> Usá este documento al inicio de un nuevo chat junto con los archivos clave listados al final.
> Cubre toda la arquitectura, decisiones tomadas, archivos entregados y estado actual.

---

## Qué es el proyecto

VTT (Virtual Tabletop) propio para D&D 5e. Stack:
- **Frontend**: React + Vite, CSS Modules, Zustand stores, Socket.io-client
- **Backend**: Node.js + Express + Socket.io + MongoDB (Mongoose) — **CommonJS** (`require/module.exports`)
- **Canvas**: HTML5 Canvas 2D con render loop propio (sin Three.js ni Pixi)
- **Auth**: JWT via cookie / header

---

## Estructura de carpetas relevante

```
vtt-backend/src/
├── models/
│   ├── Map.js               ← fogGrid como Buffer (Uint8Array), obstacles, cols, rows
│   ├── Token.js
│   └── DiceRoll.js          ← { campaignId, userId, expression, result, rolls }
├── services/
│   ├── fog.service.js       ← recalculate, reveal, hide, reset, getGrid
│   ├── dice.service.js      ← roll(expression) → { expression, total, rolls, kept?, bonus? }
│   └── permission.service.js
├── socket/
│   ├── index.js             ← entry point VERSION 2.2, ACK en join:campaign
│   ├── map.socket.js        ← fog:reveal, fog:hide, fog:reset, map:sync
│   ├── token.socket.js
│   ├── dice.socket.js       ← dice:roll → emite dice:result con { user, ...result }
│   ├── chat.socket.js
│   ├── initiative.socket.js
│   └── effects.socket.js

src/ (frontend)
├── canvas/
│   ├── GameCanvas.jsx
│   ├── renderer.js
│   └── camera.js
├── components/table/
│   ├── Toolbar.jsx + .module.css       ← topbar (sin Ping/fog:reveal/fog:hide)
│   ├── TokenPanel.jsx + .module.css    ← TokenInfoPanel rediseñado + ContextMenu + modales
│   ├── MapManagerPanel.jsx + .module.css
│   ├── RightPanel.jsx + .module.css    ← Chat + Notas CRUD + Dados tab
│   └── InitiativeTracker.jsx
├── pages/
│   ├── TablePage.jsx + .module.css     ← layout principal, listeners de socket
│   └── CampaignPage.jsx
├── services/
│   └── dice.client.js                  ← buildExpression(cantidad, dado, mode)
├── socket/
│   ├── socket.js
│   ├── emitters.js                     ← emitFogHide agregado
│   └── useSocket.js
└── store/
    ├── map.store.js
    ├── ui.store.js
    ├── chat.store.js                   ← messages, hasMore, addMessage, setHistory
    ├── initiative.store.js
    └── auth.store.js
```

---

## Layout de la mesa (TablePage)

```
┌─────────────────────────────────────────────────────────────────┐
│ TOPBAR (48px)                                                   │
│ [← Camp] [Notas] [NPC▾] [NPC Vis] [FOG] [LUZ] | [↖] [📏] | [🖼] [🗺▾] [⚔] │
├────────────────────────────────────┬────────────────────────────┤
│                                    │  PANEL DERECHO (320px)     │
│         CANVAS                     │  [💬 Chat] [📋 Notas] [🎲] │
│      (GameCanvas)                  │                            │
│                                    │  Chat: mensajes + cards    │
│  [TokenInfoPanel bottom-left]      │    de dados estilo VTT     │
│  thumb + HP bar + CA + PP          │  Notas: CRUD separadas     │
│                                    │  Dados: Normal/Vent/Desv   │
│  [InitiativeOverlay top-left]      │    + expresión libre       │
└────────────────────────────────────┴────────────────────────────┘
```

---

## Modelo de fog (IMPORTANTE)

El fog es un **`Uint8Array` lineal** guardado como `Buffer` en MongoDB:
- `fogGrid[row * cols + col]` = valor
- `0` = oculta, `1` = explorada, `2` = visible
- Área: `{ col, row, width, height }` — **NO** `{ col, row, radius }`
- Patch emitido: `{ changed: number[], values: number[] }` — índices lineales

---

## Payload de dice:result (backend → frontend)

```js
// dice.socket.js emite:
{ user: socket.user.username, ...diceService.roll(expression) }

// diceService.roll() devuelve:
{ expression, total, rolls: number[], kept?: number[], bonus?: number }
// NO incluye 'mode' — se infiere en el frontend desde la expression:
//   /kh\d/i → 'ventaja'
//   /kl\d/i → 'desventaja'
//   sino    → 'normal'
```

---

## Eventos Socket

### Emitters (frontend → backend)
```js
emitMapSync(campaignId)
emitTokenMove(campaignId, tokenId, col, row)
emitTokenCreate(campaignId, payload)
emitTokenDelete(campaignId, tokenId)
emitTokenUpdate(campaignId, tokenId, data)
emitTokenHp(campaignId, tokenId, current, temp)
emitFogReveal(campaignId, area)   // area = { col, row, width, height }
emitFogHide(campaignId, area)     // ídem
emitFogReset(campaignId)
emitPing(campaignId, col, row)
emitChatMessage / Whisper / History / Delete
emitDiceRoll(campaignId, expression, isPrivate?)
emitInitiativeStart/Set/Next/Add/Remove/End/Sync
emitConditionAdd/Remove
emitAudioPlay/Stop
emitVisualEffect
```

### Listeners (backend → frontend) — manejados en TablePage.jsx
```
map:state, map:activated
fog:patch   → { changed: number[], values: number[] }
fog:reset
token:created, token:deleted, token:moved, token:updated, token:hp
effect:condition:updated
chat:message, chat:whisper, chat:history, chat:deleted
initiative:state, initiative:turn, initiative:ended
dice:result → { user, expression, total, rolls, kept?, bonus? }
effect:ping
vtt:error
```

### Handler dice:result en TablePage.jsx
```js
'dice:result': (result) => {
  getChat().addMessage({
    id:         `dice_${Date.now()}_${Math.random()}`,
    type:       'dice',
    senderName: result.user,
    createdAt:  new Date().toISOString(),
    expression: result.expression,
    total:      result.total,
    rolls:      result.rolls,
    kept:       result.kept  ?? null,
    bonus:      result.bonus ?? 0,
    // mode NO viene del backend — se infiere en DiceRollMessage y DadosTab
  });
},
```

---

## Archivos entregados / modificados en las últimas sesiones

### Sesión 22/05/2026 — parte 1
| Archivo | Cambio |
|---|---|
| `fog.service.js` | Método `exports.hide` agregado (espejo de reveal con valor 0) |
| `map.socket.js` | Handler `fog:hide` agregado |
| `emitters.js` | `emitFogHide` agregado |

### Sesión 22/05/2026 — parte 2 (cambios visuales y UX)
| Archivo | Cambio |
|---|---|
| `Toolbar.jsx` | Eliminados botones Ping, fog:reveal, fog:hide del topbar |
| `Toolbar.module.css` | Sin cambios estructurales |
| `TokenPanel.jsx` | `TokenInfoPanel` rediseñado: thumb circular + HP bar + CA/PP horizontales |
| `TokenPanel.module.css` | Estilos nuevos del InfoPanel rediseñado |
| `RightPanel.jsx` | Dados como tab 🎲; Notas CRUD completas; chat con `DiceRollMessage` |
| `RightPanel.module.css` | Estilos de DiceRollMessage, DadosTab rediseñado, Notas CRUD |
| `TablePage.jsx` | Handler `dice:result` guarda mensaje tipo `'dice'` al chat store |

### Correcciones aplicadas luego
- **Scroll roto en chat**: `min-height:0` en `.panel` y `.messages` con `overflow-x:hidden`
- **⚠ Pendiente en TablePage.module.css** (no disponible): agregar al `.main` y `.rightPanel`:
  ```css
  .main      { min-height: 0; overflow: hidden; }
  .rightPanel { display: flex; flex-direction: column; min-height: 0; overflow: hidden; }
  ```
- **Resultados de dados no coincidían**: `DadosTab` ya no usa `rollDice()` local; lee el último `msg.type==='dice'` del chat store (resultado real del backend)
- **Colores por modo**: azul=normal, verde=ventaja, rojo=desventaja; inferidos desde la expression con `/kh\d/i` y `/kl\d/i`

---

## Estado de pendientes

### ✅ Resueltos
- `fog:hide` completo (service + socket + emitter)
- `TokenInfoPanel` rediseñado (thumb + HP + CA/PP)
- Botones Ping/fog:reveal/fog:hide eliminados del topbar
- Notas CRUD completas en RightPanel
- Dados como tab 🎲 en el header del panel
- `DiceRollMessage` card visual en el chat con colores por modo
- Resultados de dados sincronizados con el backend

### 🔴 Prioridad alta

**1. Fix scroll chat — TablePage.module.css**
Agregar `min-height:0` y `overflow:hidden` a `.main` y `.rightPanel`.
No se puede generar sin el archivo.

**2. MapEditToolbar — integrar en TablePage.jsx**
El componente existe en `MapManagerPanel.jsx` pero no está conectado.
Requiere: estado `isEditingMap` en TablePage + render condicional del sidebar sobre el canvas.
Archivos: `TablePage.jsx`, `MapManagerPanel.jsx`

### 🟡 Prioridad media

**3. Fog brush — drag reveal/hide en GameCanvas.jsx**
Backend listo. Falta: con `activeTool === 'fog:reveal'` o `'fog:hide'`, al hacer drag
emitir `{ col, row, width:1, height:1 }` por cada celda que pase el mouse.
Archivo: `GameCanvas.jsx`

**4. Asignación de tokens a jugadores**
Campo `ownerId` en `Token.js` backend (verificar). Frontend: selector en `TokenEditModal`.
Archivos: `Token.js` (backend), `TokenPanel.jsx`

**5. Medición visual en canvas**
`measureRef` existe en `GameCanvas.jsx` pero `renderer.js` no dibuja la línea.
Archivos: `renderer.js`, `GameCanvas.jsx`

### 🔵 Prioridad baja / complejo

**6. Ajuste visual interactivo de grilla**
Preview en tiempo real al cambiar cols/rows.
Archivos: `renderer.js`, `MapManagerPanel.jsx`

**7. Paredes y fog-of-war geométrico (raycasting)**
`hasLineOfSight` y `computeFOV` ya existen en `fog.service.js`.
Falta: herramienta de dibujo de segmentos en canvas + modelo de paredes en backend.

---

## Sugerencias para la próxima sesión

**Opción A — Fix scroll (5 min)**: agregar 4 líneas a `TablePage.module.css`.
Compartir ese archivo y se resuelve de inmediato.

**Opción B — Fog brush**: con el backend ya listo, conectar drag en `GameCanvas.jsx`.
Compartir `GameCanvas.jsx`.

**Opción C — MapEditToolbar**: integrar sidebar de edición de mapa.
Compartir `TablePage.jsx` + `MapManagerPanel.jsx`.

---

## Archivos clave para pedir según el punto a atacar

| Punto | Archivos necesarios |
|---|---|
| Fix scroll | `TablePage.module.css` |
| MapEditToolbar | `TablePage.jsx`, `MapManagerPanel.jsx` |
| Fog brush (drag) | `GameCanvas.jsx` |
| Medición visual | `renderer.js`, `GameCanvas.jsx` |
| Tokens a jugadores | `Token.js` (backend), `TokenPanel.jsx` |
| Paredes / fog geométrico | `renderer.js`, `GameCanvas.jsx`, modelo backend |

---

## Notas de arquitectura importantes

- Backend es **CommonJS** — nunca usar `import/export` en archivos de backend.
- `fogGrid` es `Uint8Array`/`Buffer` con valores `0/1/2`, **no** array de objetos.
- Patch de fog: `{ changed: number[], values: number[] }` — índices lineales.
- Área de fog: `{ col, row, width, height }` — **no** `{ col, row, radius }`.
- `dice:result` **no incluye `mode`** — inferirlo con `/kh\d/i` y `/kl\d/i` en el frontend.
- `DadosTab` lee el resultado desde el chat store (último `msg.type==='dice'`), nunca desde `rollDice()` local.
- `buildExpression(cantidad, dado, mode)` genera: normal=`"1d20"`, ventaja=`"2d20kh1"`, desventaja=`"2d20kl1"`.
- `imageUrl` es el campo correcto para imagen de fondo del mapa (nunca `backgroundUrl`).
- `TokenContextMenu` usa `position: fixed` con `e.clientX / e.clientY`.
- Toggles de Niebla / Iluminación / NPC en Toolbar son estado local de UI — no conectados a socket.
- Notas de sesión usan `sessionStorage`.
- `ChatPanel.jsx` y `DiceRoller.jsx` están deprecados — reemplazados por `RightPanel.jsx`.
- `fog.handler.js` generado en sesión anterior era incorrecto — no usar.
