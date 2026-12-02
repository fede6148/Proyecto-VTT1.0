# FASE I.6.10 — Cámara suave al cambiar de turno

## Objetivo

Hacer que el auto-center del turno activo no salte instantáneamente, sino que desplace la cámara suavemente entre tokens.

## Archivo reemplazado

```txt
vtt-frontend/src/canvas/GameCanvas.jsx
```

## Cambios

Se agrega interpolación de cámara:

```txt
CAMERA_TWEEN_DURATION_MS = 420
easeOutCubic()
animateCameraToCell()
```

La función usada por el auto-center ahora anima:

```txt
camera.x
camera.y
```

manteniendo el zoom actual.

## Reglas conservadas

```txt
GM:
- Centra suavemente en cualquier token activo.

PLAYER:
- Sólo centra si el token activo le pertenece.
- Sólo centra si el jugador tiene más de un token propio en el mapa.
- No mueve cámara por turnos ajenos.
```

## Protección

La animación se cancela si el usuario:

```txt
- mueve la cámara con mouse
- usa la rueda/zoom
- desmonta el canvas
```

## No se tocó

```txt
- backend
- sockets
- stores
- renderer
- token highlight
- InitiativeTool
```

## Prueba esperada

```txt
1. Iniciar combate.
2. Cambiar turno con Siguiente/Saltar.
3. La cámara se desplaza suavemente al token activo.
4. Si el usuario mueve la cámara durante el desplazamiento, la animación se cancela.
5. El highlight dorado sigue funcionando.
```
