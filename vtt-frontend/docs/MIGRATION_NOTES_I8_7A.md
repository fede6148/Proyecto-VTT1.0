# FASE I.8.7A — Limpieza automática de selección múltiple

## Objetivo

Cerrar y estabilizar la selección múltiple para evitar estados huérfanos después de cambios de mapa, sync, delete, transfer o eventos socket.

## Archivos reemplazados

```txt
vtt-frontend/src/store/map.store.js
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/socket/socket.js
vtt-frontend/src/pages/TablePage.jsx
```

## Cambios principales

### map.store.js

Se agregó normalización centralizada:

```js
normalizeSelectionState(...)
```

y acción pública:

```js
normalizeTokenSelection()
```

Reglas:

```txt
✔ Sólo conserva ids de tokens que existen en `tokens`
✔ Si queda 1 token, queda como selección simple
✔ Si quedan varios, mantiene selección múltiple
✔ Si no queda ninguno, limpia selección
✔ `selectedTokenId` siempre apunta al primer token válido
```

Se aplica en:

```txt
- setActiveMap
- setTokens
- upsertTokenForCurrentMap
- removeToken
- moveToken cuando el token sale del mapa activo
- selectToken
- toggleTokenSelection
- selectManyTokens
- addManyTokensToSelection
```

### GameCanvas.jsx

Escape ahora limpia:

```txt
✔ box-select activo
✔ selección de tokens
```

### TablePage.jsx

Se refuerza normalización después de eventos:

```txt
- token:created
- token:deleted
- token:moved
- token:transferred
```

`token:list:update` ya queda cubierto porque `setTokens()` normaliza.

## Prueba esperada

```txt
1. Seleccionar 3 tokens.
2. Borrar 1 token seleccionado desde MAS...
3. La selección debería quedar con los tokens restantes.

4. Borrar hasta dejar 1 token.
5. Debe quedar selección simple.

6. Borrar el último token seleccionado.
7. La selección debe limpiarse.

8. Seleccionar varios tokens y presionar Escape.
9. Debe limpiarse la selección.

10. Cambiar de mapa o recibir sync de otro mapa.
11. No deben quedar ids seleccionados huérfanos.
```

## No incluido

```txt
✖ Limpieza de selección al abrir cualquier modal global
✖ Selecciones persistentes por mapa
✖ Historial de selección
```
