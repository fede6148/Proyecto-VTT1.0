# FASE J.3 — Recalcular visión al modificar paredes / aperturas

## Objetivo

Cuando el GM cambia geometría del mapa, la visión y los tokens visibles deben recalcularse automáticamente.

## Archivos reemplazados

```txt
vtt-backend/src/services/sceneSync.service.js
vtt-backend/src/sockets/map.socket.js
vtt-backend/src/sockets/token.socket.js
vtt-backend/src/sockets/index.js
vtt-backend/src/game/vision/vision.service.js
vtt-backend/src/services/tokenVisibility.service.js
vtt-backend/src/services/permission.service.js

vtt-frontend/src/socket/emitters.js
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/canvas/hooks/useWallTools.js
```

## Nuevo servicio

```txt
vtt-backend/src/services/sceneSync.service.js
```

Centraliza:

```txt
✔ recalcular fog/visión por usuario
✔ recalcular tokens visibles por usuario
✔ emitir scene:fog:update
✔ emitir token:list:update
```

Antes esta lógica estaba duplicada dentro de `token.socket.js`.

## Cambios en token.socket.js

Ahora usa:

```js
sceneSyncService.syncVisionAndVisibleTokensForMap(...)
sceneSyncService.syncManyMaps(...)
```

Así `token.socket.js` no es dueño exclusivo de la sincronización de visión.

## Cambios en map.socket.js

Después de eventos de geometría:

```txt
wall:added
wall:deleted
opening:toggled
opening:added
opening:deleted
opening:updated
```

se llama:

```js
syncGeometryVision(io, campaignId, targetMap)
```

para recalcular visión y lista visible por socket.

## Frontend

Los archivos frontend se incluyen para reemplazo consistente y verificación de eventos, pero no cambian la lógica.

## Prueba esperada

```txt
1. Entrar como jugador con token que aporta visión.
2. Crear pared entre token y zona visible.
3. La zona detrás de la pared debería dejar de estar visible actual.
4. Abrir una puerta.
5. La zona detrás de la puerta debería actualizarse.
6. Cerrar la puerta.
7. La visión debería bloquearse de nuevo.
8. Crear/eliminar ventana y verificar recálculo.
```

## Nota

Esto no crea `wall.socket.js`. Se mantiene todo en `map.socket.js`, porque tu backend actual ya centraliza ahí los eventos de paredes/aperturas.
