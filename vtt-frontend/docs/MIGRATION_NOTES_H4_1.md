# FASE H.4.1 — Fix selección de mapa destino en Spawn Area

## Archivo reemplazado

```txt
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
```

## Problema

El selector mostraba un mapa elegido, pero internamente `selectedMap` quedaba `undefined` porque se estaba comparando el objeto completo del mapa contra el string del id.

Eso provocaba:

```txt
- Botón “Elegir Area Spawn” deshabilitado.
- Cursor de prohibido.
- Resumen “Sin mapa”.
- Transferencia siempre a Col 0 / Row 0.
```

## Corrección

Todas las comparaciones de mapa ahora usan `toId(map)`:

```js
maps.find(m => sameId(toId(m), selectedMapId))
```

También la activación usa:

```js
mapApi.activate(campaignId, toId(selectedMap))
```

## Validación

1. Abrir Jugadores.
2. Elegir mapa destino.
3. Ver que el resumen muestra el nombre del mapa y su Spawn Area.
4. Confirmar que “Elegir Area Spawn” está habilitado.
5. Transferir tokens y verificar que no van a 0,0 salvo que el spawn realmente sea 0,0.
