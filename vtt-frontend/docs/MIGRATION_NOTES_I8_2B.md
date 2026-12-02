# FASE I.8.2b — Pan con click derecho

## Objetivo

Cambiar la interacción principal de pan para que no dependa del botón medio del mouse.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/GameCanvas.jsx
```

Se incluyen también los archivos de I.8.2 sin cambios para mantener reemplazo directo:

```txt
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/store/ui.store.js
vtt-frontend/src/store/map.store.js
```

## Interacción actualizada

```txt
Click derecho + arrastrar:
- Pan / mover cámara.

Click medio + arrastrar:
- Sigue funcionando como pan opcional.

Click izquierdo + arrastrar en mapa vacío:
- Box select de tokens.

Shift + click izquierdo:
- Agrega/quita token de selección múltiple.

Shift + arrastrar en mapa vacío:
- Agrega tokens por box select a la selección existente.
```

## Detalle técnico

`onMouseDown` ahora acepta `e.button === 2` y lo trata como pan.

También se agrega un listener `contextmenu` sobre el canvas para evitar que aparezca el menú contextual del navegador al usar click derecho.

## Prueba esperada

```txt
1. Click derecho + arrastrar sobre el mapa: mueve la cámara.
2. Click izquierdo + arrastrar en vacío: sigue haciendo box select.
3. Shift + click sobre token: sigue seleccionando múltiples.
4. Click medio, si existe, sigue funcionando como pan opcional.
5. No debería aparecer el menú contextual del navegador sobre el canvas.
```
