# FASE I.6.9 — Auto-center del token con turno activo

## Objetivo

Centrar automáticamente la cámara cuando cambia el turno, pero sólo para quienes realmente necesitan verlo.

## Regla implementada

```txt
GM:
- Centra la cámara en cualquier token cuyo turno esté activo.

PLAYER:
- Sólo centra si el token activo le pertenece.
- Sólo centra si el jugador tiene más de un token propio en el mapa.
- No centra cuando el turno es de otro jugador.
- No centra cuando el turno es de un NPC ajeno.
```

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/GameCanvas.jsx
```

## Cómo funciona

`GameCanvas.jsx` ahora lee el estado de iniciativa desde:

```js
useInitiativeStore.getState()
```

y detecta el combatiente actual:

```txt
initiative.combatants[initiative.currentIdx]
```

Luego busca el token en `map.store`:

```txt
tokens[currentTurnTokenId]
```

Si debe centrar, usa la función existente:

```js
centerCameraOnCell(activeMap, token.col, token.row, false)
```

Se mantiene el zoom actual y no se persiste la cámara automáticamente para evitar sobrescribir la cámara manual del usuario.

## Protección contra movimientos repetidos

Se guarda una clave interna por:

```txt
combatId + round + currentIdx + tokenId + mapId
```

para que no recentre en cada frame, sólo cuando cambia realmente el turno.

## No se tocó

```txt
- backend
- sockets
- InitiativeTool.jsx
- emitters.js
- initiative.store.js
- map.store.js
- Toolbar.module.css
```

## Prueba esperada

```txt
1. GM cambia turno: la cámara centra en cualquier token actual.
2. Player con 1 solo token: no se mueve automáticamente.
3. Player con 2+ tokens: si el turno es de uno de sus tokens, centra.
4. Player no dueño: no se mueve.
5. Siguiente / Saltar / Quitar siguen actualizando el highlight visual.
```
