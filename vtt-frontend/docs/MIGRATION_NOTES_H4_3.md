# FASE H.4.3 — Persistencia real del Spawn Area

## Problema

El frontend estaba enviando:

```js
{
  spawnCol,
  spawnRow,
  spawn: { col, row },
  settings: { spawn: { col, row } }
}
```

pero `map.controller.js` no persistía esos campos. Solo aceptaba settings como:

```txt
darkness
globalLight
gridColor
gridEnabled
```

Por eso el doble click parecía guardar el Spawn Area, pero al transferir se usaba el fallback del centro del mapa.

## Archivos reemplazados

```txt
frontend:
src/canvas/GameCanvas.jsx
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/store/ui.store.js
src/api/map.api.js

backend:
src/controllers/map.controller.js
src/models/Map.js
```

## Cambios backend

`Map.js` ahora incluye:

```js
spawnCol
spawnRow
settings.spawn.col
settings.spawn.row
```

`map.controller.js` ahora acepta en update:

```js
spawnCol
spawnRow
spawn
settings.spawn
```

y emite `map:updated` con:

```js
spawnCol
spawnRow
settings
```

## Cambios frontend

Después de guardar Spawn Area:

```txt
- actualiza activeMap
- ejecuta emitMapSync
- refresca el mapa destino desde backend
```

Antes de transferir:

```txt
- refresca el mapa destino desde backend
- usa el Spawn Area persistido
- loguea [PARTY TRANSFER USING SPAWN]
```

## Validación

1. Reiniciar backend.
2. Elegir mapa destino.
3. Click en Elegir Area Spawn.
4. Navegar con mouse/rueda.
5. Doble click en una celda lejos del centro.
6. Ver toast con coordenadas.
7. Volver a Jugadores.
8. Transferir tokens.
9. Ver consola:

```txt
[PARTY TRANSFER USING SPAWN]
```

Debe mostrar coordenadas distintas al centro.
