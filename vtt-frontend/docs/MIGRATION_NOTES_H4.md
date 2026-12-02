# FASE H.4 — Elegir Spawn Area en mapa real

## Archivos reemplazados

```txt
frontend:
src/canvas/GameCanvas.jsx
src/store/ui.store.js
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/api/map.api.js

backend:
src/controllers/map.controller.js
src/models/Map.js
```

## Cambio principal

Se elimina la elección del Spawn Area dentro de un preview.

Ahora el flujo es:

```txt
Jugadores → Mapa destino → Elegir Area Spawn
```

1. Se activa el mapa elegido.
2. No se mueve ningún token.
3. La cámara se centra en el Spawn Area guardado del mapa.
4. Si el mapa no tiene Spawn Area, se usa el centro del mapa.
5. El sistema entra en modo `spawnArea:select`.
6. Doble click sobre el mapa real guarda el Spawn Area.
7. Los tokens solo se mueven al usar `Mover X` o `Toda la party`.

## UI de transferencia

La lista de tokens queda simplificada:

```txt
checkbox | avatar | nombre del token | dueño
```

## Persistencia backend

`Map` ahora guarda:

```js
spawnCol
spawnRow
settings.spawn.col
settings.spawn.row
```

`map.controller.update` acepta:

```js
{
  spawnCol,
  spawnRow,
  spawn: { col, row },
  settings: { spawn: { col, row } }
}
```

## Validación

1. Abrir Jugadores.
2. Elegir mapa destino.
3. Click en `Elegir Area Spawn`.
4. Confirmar que se activa ese mapa.
5. Confirmar que la cámara se centra en el spawn guardado o centro del mapa.
6. Hacer doble click en el mapa.
7. Ver toast de guardado.
8. Volver a Jugadores.
9. Mover jugador o party.
10. Confirmar que aparecen en el Spawn Area guardado.
