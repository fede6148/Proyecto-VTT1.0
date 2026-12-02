# FASE H.2 — Separar Gestión de mapas y Transferencia de jugadores

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/maps/MapManagerDropdown.jsx
src/components/table/gm-panel/tools/maps/MapListView.jsx
src/components/table/gm-panel/tools/maps/MapsTool.jsx
src/components/table/gm-panel/popovers/ScenePopover.jsx
src/components/table/gm-panel/popovers/PlayersPopover.jsx
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/socket/emitters.js
```

## Cambios

### Escena → Gestión de mapas

Ahora contiene:

```txt
- Mapa actual destacado
- Mapas cargados directamente
- Crear nuevo mapa
```

Se eliminan de esta sección:

```txt
- Sala de Espera como opción separada
- Mover party a...
```

### Jugadores

Ahora contiene:

```txt
- Transferencia visual por jugador
- Transferencia de varios tokens
- Mover toda la party
```

## Regla final

```txt
Escena = mapas y herramientas de escena
Jugadores = transferencia de jugadores/party
```

## Validación

1. Abrir Escena → Gestión de mapas.
2. Confirmar que no aparecen “Sala de Espera” ni “Mover party a...”.
3. Confirmar que se ve el mapa actual destacado.
4. Confirmar que los mapas cargados aparecen directamente.
5. Abrir Jugadores.
6. Confirmar que aparece la transferencia visual.
