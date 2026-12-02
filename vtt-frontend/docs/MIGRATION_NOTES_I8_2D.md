# FASE I.8.2d — Crear token con CTRL + click derecho

## Objetivo

Eliminar el conflicto entre:

```txt
Click derecho + arrastrar:
- Pan / mover cámara

Click derecho sobre mapa vacío:
- Crear token
```

## Nueva regla

```txt
Click derecho + arrastrar:
- Pan / mover cámara.

Click derecho simple sobre mapa vacío:
- No crea token.

CTRL + click derecho sobre mapa vacío:
- Abre creación de token.

Click derecho sobre un token:
- Mantiene el menú contextual del token.
```

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/GameCanvas.jsx
```

Se incluyen también los archivos de I.8.2 sin cambios para reemplazo directo:

```txt
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/store/ui.store.js
vtt-frontend/src/store/map.store.js
```

## Cambio técnico

En `onContextMenu`, la creación de token ahora requiere:

```js
if (!e.ctrlKey) return;
```

antes de abrir:

```js
setCreateModal({ col, row, mapId });
```

## Prueba esperada

```txt
1. Click derecho + arrastrar en mapa vacío:
   - mueve la cámara.
   - no abre crear token.

2. Click derecho simple en mapa vacío:
   - no abre crear token.

3. CTRL + click derecho en mapa vacío:
   - abre crear token.

4. Click derecho sobre token:
   - sigue abriendo menú contextual del token.
```
