# FASE H.4.2 — Pan/zoom en modo Elegir Spawn Area

## Archivos reemplazados

```txt
src/canvas/GameCanvas.jsx
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/store/ui.store.js
src/api/map.api.js
src/controllers/map.controller.js
src/models/Map.js
```

## Problema corregido

En modo:

```txt
spawnArea:select
```

el `GameCanvas` no permitía pan con mouse porque la lógica de pan estaba limitada a:

```txt
activeTool === 'select'
```

Por eso el GM no podía moverse por el mapa para elegir mejor el área.

## Cambio

Ahora, cuando está activo `spawnArea:select`:

```txt
- Click izquierdo + arrastrar → mueve la cámara
- Botón central + arrastrar → mueve la cámara
- Rueda del mouse → zoom normal
- Doble click → guarda el Spawn Area
```

## Importante

Los tokens NO se mueven al elegir Spawn Area.

Solo se mueven al usar:

```txt
Toda la party
Mover seleccionados
```

## Sobre tokens y centro del mapa

Si no se pudo elegir/guardar un Spawn Area, la transferencia usa el centro del mapa por defecto. Con este fix, el GM ya debería poder navegar el mapa, hacer doble click en la celda deseada y guardar el Spawn Area real.
