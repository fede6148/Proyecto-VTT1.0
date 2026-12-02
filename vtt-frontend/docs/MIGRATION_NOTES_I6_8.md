# FASE I.6.8 — Highlight del token con turno activo

## Objetivo

Resaltar en el mapa el token cuyo turno está activo en la iniciativa.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/canvas/renderers/token.renderer.js
```

## Cambios

### GameCanvas.jsx

Se importa `useInitiativeStore` y se calcula:

```js
currentTurnTokenId
```

desde:

```txt
initiative.combatants[initiative.currentIdx].tokenId
```

o como fallback:

```txt
initiative.combatants[initiative.currentIdx].id
```

Ese ID se pasa al `renderFrame()` dentro de `uiState`.

### renderer.js

Al dibujar tokens, compara:

```txt
token._id / token.id === currentTurnTokenId
```

y pasa `isCurrentTurn` a `drawToken()`.

### token.renderer.js

`drawToken()` acepta un parámetro extra:

```js
isCurrentTurn = false
```

Cuando es true dibuja:

```txt
- aro dorado pulsante
- glow externo
- borde dorado reforzado
- badge pequeño “Turno”
```

## No se tocó

```txt
- backend
- sockets
- stores
- lógica de iniciativa
- drag de tokens
```

## Prueba esperada

```txt
1. Iniciar combate.
2. Tirar/definir iniciativa.
3. El token del turno actual queda resaltado en el mapa.
4. Pulsar Siguiente o Saltar.
5. El highlight pasa al nuevo token actual.
6. Quitar un combatiente actual actualiza el highlight al siguiente.
```
