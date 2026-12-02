# FASE J.4.2 — Smooth Fog cacheado

## Objetivo

Recuperar el fog orgánico/suave tipo opción B sin congelar la página.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/game/fog/fog.renderer.js
```

## Qué cambia

```txt
✔ Smooth Fog vuelve a estar disponible.
✔ La máscara se recalcula sólo cuando cambia fogGrid o el layout.
✔ En cada frame normal sólo se reutilizan canvas cacheados.
✔ Si el mapa supera un límite seguro, cae automáticamente a render por grilla.
✔ No toca backend.
✔ No toca visionRangeFeet.
✔ No toca paredes/openings.
```

## Límite de seguridad

```js
MAX_SMOOTH_MASK_PIXELS = 16_000_000
```

En mapas más grandes se usa automáticamente el fog por grilla para evitar cuelgues.

## Prueba recomendada

```txt
1. Reemplazar los dos archivos.
2. Reiniciar frontend.
3. Entrar como GM.
4. Confirmar que el mapa abre sin congelarse.
5. Entrar como jugador FLORA.
6. Mover token.
7. Confirmar scene:fog:update y token:list:update.
8. Revisar si el borde del fog se ve más suave.
```

## Si vuelve a ponerse lento

Bajar el límite o dejar:

```js
smooth: false
```

en `renderer.js` hasta ajustar parámetros.
