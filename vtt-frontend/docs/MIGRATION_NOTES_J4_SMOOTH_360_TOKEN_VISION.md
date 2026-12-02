# FASE J.4 — Smooth 360° Token Vision

## Objetivo

Reemplazar la sensación visual de fog por celdas cuadradas por una visión 360° más orgánica y suave, manteniendo el backend autoritativo.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/fov.engine.js
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/game/fog/fog.renderer.js
vtt-frontend/src/components/table/panels/TokenPanel.jsx
vtt-frontend/src/components/table/panels/TokenPanel.module.css
vtt-frontend/src/store/map.store.js
vtt-frontend/src/socket/emitters.js

vtt-backend/src/game/vision/fog.engine.js
vtt-backend/src/game/vision/vision.service.js
vtt-backend/src/game/vision/vision.socket.js
vtt-backend/src/models/Map.js
vtt-backend/src/models/Token.js
vtt-backend/src/sockets/token.socket.js
vtt-backend/src/services/sceneSync.service.js
```

## Backend

### Token.js

Se agrega:

```js
visionRangeFeet: { type: Number, default: 30 }
```

Se mantiene:

```js
visionRadius
```

como compatibilidad legacy.

### Map.js

Se agrega:

```js
settings.gridFeet: { type: Number, default: 5 }
```

Esto permite interpretar:

```txt
1 celda = 5 pies
```

### fog.engine.js

La visión ahora usa:

```txt
visionRangeFeet / gridFeet = radio en celdas
```

Ejemplos:

```txt
30 ft / 5 ft = 6 celdas
60 ft / 5 ft = 12 celdas
```

Sigue usando línea de visión contra paredes/openings.

## Frontend

### TokenPanel.jsx

La UI ahora muestra visión en pies:

```txt
Rango de visión: 30 pies
```

y guarda:

```js
visionRangeFeet
```

Además envía `visionRadius` calculado para compatibilidad.

### fog.renderer.js

El fog ya no se dibuja como rectángulos por celda.

Nuevo render:

```txt
1. Dibuja todo oculto.
2. Abre una máscara orgánica/suave para explorado + visible.
3. Aplica fog gris sólo sobre explorado.
4. Deja visible actual limpio.
```

Esto produce una silueta tipo opción B, más continua y menos serruchada.

## Prueba esperada

```txt
1. Crear o editar token.
2. Setear visión en 30 ft.
3. Mover token.
4. Confirmar que scene:fog:update llega.
5. Visualmente el borde del fog debería verse suave/orgánico, no cuadrado.
6. Cambiar a 60 ft y verificar mayor radio.
7. Confirmar que paredes/puertas siguen bloqueando.
```

## Nota técnica

El backend sigue usando `fogGrid` para persistencia y permisos.
El suavizado es visual en frontend, por máscara canvas.
