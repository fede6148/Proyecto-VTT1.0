# FASE H.4.5 — Panel Jugadores fijo + scroll solo en tokens

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/maps/PartyTransferView.jsx
src/components/table/gm-panel/popovers/PlayersPopover.jsx
```

## Cambios

```txt
- La ventana del botón Jugadores queda fija.
- Se elimina el scroll general del panel.
- La única zona con scroll es Tokens de jugador.
- Las filas de tokens son más compactas.
- El dueño y mapa del token quedan en una segunda línea más baja.
```

## Uso de botones de selección

### Ninguno / Todos

El primer botón alterna según el estado actual:

```txt
Todos   → selecciona todos los tokens de jugador.
Ninguno → si ya estaban todos seleccionados, deselecciona todos.
```

### Mapa activo

Selecciona solamente los tokens de jugador que actualmente están en el mapa activo del GM.

Sirve para mover solo los jugadores presentes en la escena actual.

### Limpiar

Quita toda la selección manual.

Después de usarlo, no se moverá ningún token hasta volver a seleccionar uno o usar “Toda la party”.
