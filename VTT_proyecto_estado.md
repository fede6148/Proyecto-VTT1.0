# VTT Personal — Estado del proyecto (actualizado)

## Stack
- **Backend:** Node.js + Express + Socket.IO + MongoDB (Atlas) + Mongoose
- **Frontend:** React + Vite + Canvas 2D + Zustand + socket.io-client

## Estructura de carpetas
```
VTT personal/
├── vtt-backend/
└── vtt-frontend/
    └── src/
        ├── api/
        ├── canvas/          ← GameCanvas, renderer, camera
        ├── components/table/
        ├── pages/
        ├── socket/
        └── store/
```

---

## Backend — Estado actual

Puerto: 3001. Tests: 111/111 ✅

### Fix aplicado en esta sesión
**`src/middleware/upload.middleware.js`** — `destination` usaba `/tmp` hardcodeado (falla en Windows). Cambiado a `os.tmpdir()` para compatibilidad cross-platform.

### Fix pendiente (aún no aplicado)
**`src/controllers/asset.controller.js`** — El tipo de asset llega como query param (`?type=token`) pero el controller lo lee solo de `req.body.type`. Fix:
```js
// línea 4 — antes:
const type = req.body.type || 'other';
// después:
const type = req.query.type || req.body.type || 'other';
```

**`src/routes/asset.routes.js`** — El middleware de upload se inicializa con tipo estático. Debe leerlo del query param para que el fileFilter y el límite de tamaño sean correctos:
```js
// antes (probable):
router.post('/', upload('other'), assetController.upload);

// después:
router.post('/', (req, res, next) => {
  const type = req.query.type || 'other';
  upload(type)(req, res, next);
}, assetController.upload);
```

### Socket — `join:campaign` (sin cambios, ya correcto)
```js
socket.on('join:campaign', (campaignId, ack) => {
  const prev = [...socket.rooms].filter(r => r.startsWith('campaign:'));
  prev.forEach(r => socket.leave(r));
  socket.join('campaign:' + campaignId);
  socket.campaignId = campaignId;
  socket.emit('joined:campaign', { campaignId });
  if (typeof ack === 'function') ack();
});
```

### Nota sobre `map:state`
El evento `map:state` que emite el backend debería incluir el objeto `map` completo además de `fog` y `tokens`:
```js
// formato esperado por el frontend:
socket.emit('map:state', {
  map:    { _id, name, cols, rows, backgroundUrl, ... },  // ← importante
  fog:    { grid, cols, rows },
  tokens: [...],
});
```
Si el backend no incluye `map`, el `activeMap` del store no se actualiza en el sync inicial y el canvas no muestra el fondo.

---

## Frontend — Archivos modificados en esta sesión

### Archivos estables (no tocar)
- `src/api/map.api.js`
- `src/api/asset.api.js`
- `src/api/campaign.api.js`
- `src/api/client.js`
- `src/components/table/TokenPanel.jsx`
- `src/components/table/AssetPanel.jsx` + `.module.css`
- `src/canvas/camera.js`

### Archivos reemplazados — usar versiones nuevas

#### `src/socket/socket.js`
- `joinCampaign` ahora tiene **timeout de 8 segundos** en dos niveles (esperando `connect` y esperando ACK). Si el servidor no responde, resuelve igual para no colgar la UI.
- `disconnectSocket` limpia todos los listeners antes de desconectar.

#### `src/socket/useSocket.js`
- **Fix crítico para tokens que no aparecían.** El `useEffect` anterior capturaba `socket = null` en el primer render y nunca reintentaba.
- Nueva versión usa `handlersRef` para mantener callbacks frescos sin re-ejecutar el effect.
- Se re-registra en cada evento `connect` para sobrevivir reconexiones.
- `useSockets` limpia correctamente en el cleanup.

#### `src/pages/TablePage.jsx`
- Handler `map:activated` robusto: si el backend emite solo `{ mapId, name }` sin el objeto completo, hace fetch via `mapApi.getOne()`. Después de cualquier activación, re-pide `map:sync`.
- Import agregado: `mapApi` desde `@/api/map.api`.

#### `src/store/map.store.js`
- `initFromSync` acepta campo `map` en el payload y lo guarda como `activeMap` (incluye `backgroundUrl`).
- `removeToken` auto-deselecciona si el token eliminado era el seleccionado.
- `moveToken` y `updateTokenHp` son defensivos (no crashean si el token no existe).

#### `src/canvas/renderer.js`
- **Fix crítico de imagen de fondo:** el `loadImage` anterior retornaba el objeto `img` antes de que cargara → el renderer siempre mostraba el fondo sólido. Nueva `getImage()` usa flag `ready` que solo se activa en `onload`.
- Soporta `backgroundUrl` (convención actual) y `imageUrl` (legado): `activeMap.backgroundUrl ?? activeMap.imageUrl`.
- Tokens defensivos: no crashea si `col` o `row` son `null`.

#### `src/canvas/GameCanvas.jsx`
- **Fix wheel:** `onWheel` de React no puede llamar `preventDefault()` en eventos pasivos. El wheel ahora se registra con `addEventListener('wheel', handler, { passive: false })` en un `useEffect` nativo. El `onWheel` del JSX fue eliminado.
- **Drag & drop de imagen sobre el canvas:** arrastrás una imagen → la sube como asset tipo `'map'` via `assetApi.upload()` → actualiza el mapa con `backgroundUrl` via `mapApi.update()` → actualiza el store local inmediatamente.
- Muestra overlay visual al arrastrar y mensaje de estado del upload.

#### `src/canvas/GameCanvas.module.css`
- Agregadas clases `.dropOverlay` y `.uploadMsg` para el drag & drop.
- Si ya existe el archivo, solo agregar esas dos clases.

---

## Convenciones del proyecto
- CSS Modules en todos los componentes (`styles.x`)
- Stores de Zustand accedidos fuera de React con `useXStore.getState()`
- Emitters de socket siempre a través de `src/socket/emitters.js`
- API calls siempre a través de `src/api/` usando `client` (axios con refresh automático)
- El GM se detecta en runtime:
  ```js
  campaign.members.some(
    m => (m.userId?._id ?? m.userId) === (user?._id ?? user?.id)
      && ['owner', 'gm'].includes(m.role)
  )
  ```

---

## Próximos pasos (en orden sugerido)

1. **TokenSheet** — Ficha completa del personaje desde la mesa. Click en un token propio (o cualquiera si eres GM) abre un modal/panel lateral con stats, HP, condiciones, notas. Los datos vienen de la colección `Character` ya existente en el backend.

2. **Fog of War interactivo desde el GM** — Brush de reveal/hide sobre el canvas con las herramientas `fog:reveal` y `fog:hide` ya presentes en el Toolbar. El emitter `emitFogReveal` ya existe en `emitters.js`.

3. **Panel de personajes** — Desde la mesa, el GM ve todos los personajes de la campaña; los jugadores ven el suyo. Gestión rápida de HP y condiciones sin abrir la ficha completa.

4. **Efectos visuales en canvas** — Ping animado (onda expansiva en la celda), highlight de token seleccionado con animación pulsante, movimiento suave de tokens (interpolación entre celdas).

5. **Iniciativa mejorada** — Drag & drop para reordenar el orden de iniciativa, indicador visual en el canvas del token cuyo turno es.

---

## Errores resueltos en esta sesión
| Error | Causa | Fix |
|---|---|---|
| 401 al cargar / socket Error: Unauthorized | Socket conectaba antes de que el token estuviera listo | Ya estaba bien en el código, era timing del primer render |
| Tokens no aparecen sin refresh | `useSockets` capturaba `socket=null` en mount | `useSocket.js` reescrito con `handlersRef` + re-registro en `connect` |
| "message channel closed" | Promises de `joinCampaign` nunca resolvían si el ACK fallaba | Timeout de 8s en `socket.js` |
| `unable to preventDefault` en wheel | React registra wheel como passive por defecto | Listener nativo con `{ passive: false }` |
| Upload de assets → 500 | Multer usaba `/tmp` hardcodeado (no existe en Windows) | `os.tmpdir()` en `upload.middleware.js` |
| Imagen de fondo del mapa no aparece | `loadImage` retornaba img antes de cargar; campo `imageUrl` vs `backgroundUrl` | `getImage()` con flag `ready` + soporte dual de campo |
