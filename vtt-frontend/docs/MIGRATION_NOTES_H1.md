# FASE H.1 — Transferencia visual por jugador

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/socket/emitters.js
```

## Qué agrega

En:

```txt
GM Panel → Escena → Gestión de mapas → Mover party
```

ahora se puede:

```txt
- Ver lista de tokens de jugador
- Seleccionar todos
- Seleccionar solo los del mapa activo
- Limpiar selección
- Mover tokens seleccionados
- Mover toda la party completa
```

## Backend

No requiere cambio backend.

El backend actual ya acepta:

```js
{
  campaignId,
  mapId,
  col,
  row,
  tokenIds
}
```

en `party:transfer`.

Si `tokenIds` es `null`, mueve toda la party.
Si `tokenIds` es un array, mueve solo esos tokens.

## Cambio en emitters

`emitPartyTransfer` ahora acepta callback opcional para leer el ack del backend:

```js
emitPartyTransfer(campaignId, mapId, col, row, tokenIds, callback)
```

## Validación

1. Crear varios tokens de jugador.
2. Abrir `Escena → Gestión de mapas → Mover party`.
3. Verificar que aparecen en la lista.
4. Seleccionar un jugador.
5. Elegir mapa destino.
6. Mover.
7. Validar que solo ese token cambió de mapa.
8. Repetir con “Toda la party”.
