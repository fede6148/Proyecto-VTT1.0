# FASE I.8.6A — Feedback visual de movimiento grupal

## Objetivo

Mejorar la respuesta visual cuando se arrastran varios tokens seleccionados.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/hooks/useTokenDrag.js
vtt-frontend/src/canvas/renderers/token.renderer.js
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/store/ui.store.js
```

## Qué cambia

Durante un drag grupal:

```txt
✔ Todos los tokens del grupo reciben preview visual
✔ Si el movimiento es válido, el grupo se marca como movimiento grupal
✔ Si el movimiento está bloqueado, todos los tokens del grupo muestran borde rojo
✔ Aparece una etiqueta breve: “Grupo bloqueado” o “Grupo fuera del mapa”
```

## Motivos de bloqueo cubiertos

```txt
group-out-of-bounds
group-token-collision
```

## Cómo funciona

`useTokenDrag` ahora guarda en `dragRef.current.collisionPreview`:

```js
{
  valid: false,
  isGroup: true,
  tokenId: anchorTokenId,
  tokenIds: [...groupTokenIds],
  reason: 'group-token-collision',
  message: 'Grupo bloqueado'
}
```

`GameCanvas` ya pasaba `collisionPreview` al renderer en cada frame.

`token.renderer.js` ahora reconoce `collisionPreview.tokenIds` y aplica el feedback
a todos los tokens del grupo, no sólo al token ancla.

## No incluido todavía

```txt
✖ Validación individual contra paredes para cada token del grupo
✖ Preview detallado por cada causa específica
✖ Sonido o toast en bloqueo
```

## Prueba esperada

```txt
1. Seleccionar 2+ tokens.
2. Arrastrar el grupo a una zona libre.
3. Los tokens deberían verse como grupo en movimiento.
4. Intentar llevarlos fuera del mapa.
5. Todos deberían mostrar feedback rojo y etiqueta “Grupo fuera del mapa”.
6. Intentar llevarlos sobre un token externo.
7. Todos deberían mostrar feedback rojo y etiqueta “Grupo bloqueado”.
```
