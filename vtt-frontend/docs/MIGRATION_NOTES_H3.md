# FASE H.3 — Jugadores UI + Spawn Area por mapa

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/components/table/gm-panel/popovers/PlayersPopover.jsx
```

## Cambios visuales

En `Jugadores`:

```txt
- "Mapa activo" queda como sección normal.
- Se elimina el header interno "Mover jugadores" con botones laterales.
- La descripción queda sin recuadro.
- Se eliminan botones "Usar Sala de Espera" y "Usar spawn guardado".
- Se reemplaza Spawn Col / Spawn Row por Spawn Area.
```

## Nuevo sistema: Spawn Area

El Spawn Area:

```txt
- es único por mapa
- se carga desde spawnCol/spawnRow, spawn.col/spawn.row o settings.spawn
- si el mapa no tiene spawn, cae al centro del mapa
- se puede editar haciendo click en el preview
- se puede ajustar por Col/Row
- se puede guardar en el mapa
```

## Refresh post transferencia

Después de transferir jugadores, se ejecuta:

```js
emitMapSync(campaignId)
```

para reforzar el refresh y evitar que al cambiar al mapa destino no aparezcan los tokens.

## Nota sobre 401

Si sigue apareciendo:

```txt
GET /api/campaigns/:campaignId/maps 401 Unauthorized
```

eso no viene de la UI de transferencia en sí, sino de la sesión/auth al consultar mapas.
