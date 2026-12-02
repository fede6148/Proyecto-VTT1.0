# FASE H.4.4 — Spawn Area robusto con backup local

## Problema

Aunque el mapa recibía `map:updated`, la transferencia seguía usando el centro del mapa. El flujo dependía de que el mapa actualizado volviera desde backend/WS antes de abrir otra vez el panel.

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

## Qué cambia

Al hacer doble click en el mapa real para guardar Spawn Area:

```txt
- se envía PATCH al backend
- se actualiza activeMap
- se ejecuta emitMapSync
- se guarda además backup local en localStorage
```

El backup local usa:

```txt
vtt:spawnArea:<campaignId>:<mapId>
```

Antes de transferir jugadores:

```txt
1. PartyTransferView refresca el mapa con getOne.
2. Busca primero Spawn Area en localStorage.
3. Si no existe, usa spawnCol/spawnRow o settings.spawn.
4. Si no existe nada, recién ahí usa centro del mapa.
```

## Logs nuevos

Al guardar Spawn Area:

```txt
[SPAWN AREA SAVE REQUEST]
[SPAWN AREA SAVED]
```

Al transferir:

```txt
[PARTY TRANSFER USING SPAWN]
```

Ese log debe mostrar `localSpawn` y `spawn` con las coordenadas elegidas.

## Validación

1. Reiniciar frontend y backend.
2. Abrir Jugadores.
3. Elegir mapa destino.
4. Elegir Area Spawn en mapa.
5. Mover cámara si hace falta.
6. Doble click lejos del centro.
7. Ver `[SPAWN AREA SAVED]` en consola.
8. Abrir Jugadores de nuevo.
9. Ver que `Spawn Area actual` muestra esas coordenadas.
10. Transferir.
11. Ver `[PARTY TRANSFER USING SPAWN]` con esas coordenadas.
