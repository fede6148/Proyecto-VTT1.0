# FASE J.4.3 — GM Fog Bypass + Player Safe Fog

## Problema

Después de J.4.2 el mapa del GM quedaba negro y sólo se veían paredes editadas.

El socket funcionaba y llegaba:

```txt
scene:fog:update
```

pero el renderer estaba aplicando la niebla también a la vista GM.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/game/fog/fog.renderer.js
```

## Qué cambia

```txt
✔ El fog se renderiza sólo si NO es GM.
✔ El GM vuelve a ver mapa + paredes + tokens.
✔ El jugador sigue usando fog.
✔ Se desactiva smooth fog para recuperar estabilidad visual.
✔ No toca backend.
✔ No toca visionRangeFeet.
✔ No toca paredes/openings.
```

## Prueba

```txt
1. Reemplazar los dos archivos.
2. Reiniciar frontend.
3. Entrar como GM.
4. Confirmar que el mapa ya no está negro.
5. Entrar como FLORA.
6. Confirmar que FLORA ve sólo lo revelado por su token.
7. Mover el token y verificar scene:fog:update.
```

## Próximo paso

Una vez estable:

```txt
J.4.4 — Smooth Fog liviano:
- máscara a baja resolución
- cache por versión de fogGrid
- toggle visual desde settings
```
