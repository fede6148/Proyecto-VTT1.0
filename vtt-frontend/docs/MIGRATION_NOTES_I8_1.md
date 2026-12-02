# FASE I.8.1 — Base de selección múltiple de tokens

## Objetivo

Agregar una base segura para seleccionar múltiples tokens sin romper el drag actual.

## Archivos reemplazados

```txt
vtt-frontend/src/store/map.store.js
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/canvas/renderers/token.renderer.js
vtt-frontend/src/canvas/hooks/useTokenDrag.js
```

## Cambios principales

### map.store.js

Se agrega:

```js
selectedTokenIds: []
toggleTokenSelection(id)
selectManyTokens(ids)
addManyTokensToSelection(ids)
clearTokenSelection()
isTokenSelected(id)
```

`selectToken(id)` mantiene compatibilidad con selección simple y también actualiza:

```js
selectedTokenIds: [id]
```

### GameCanvas.jsx

Nueva interacción:

```txt
Shift + click sobre token = agregar/quitar de selección múltiple
Click normal sobre token = selección simple + drag normal
Click en mapa vacío = limpiar selección
```

Reglas de permisos:

```txt
GM:
- Puede seleccionar cualquier token.

PLAYER:
- Sólo puede seleccionar tokens propios.
```

### renderer.js

Pasa a `drawToken()`:

```js
isMultiSelected
```

desde `mapState.selectedTokenIds`.

### token.renderer.js

Agrega visual de selección múltiple:

```txt
- aro azul externo
- glow leve azul
- línea punteada animada
```

Si el token también es el turno actual, mantiene el highlight dorado de turno.

## No incluido todavía

```txt
- Box select
- Movimiento grupal
- Barra de acciones grupales
- Eliminar múltiples
- Condiciones múltiples
```

Eso queda para I.8.2+.

## Prueba esperada

```txt
1. Click normal en token: se selecciona sólo ese token.
2. Shift + click en otro token: se agrega a la selección.
3. Shift + click nuevamente en un token seleccionado: se quita.
4. Click en mapa vacío: limpia la selección.
5. Drag normal sobre token: sigue moviendo un token como antes.
6. Los tokens seleccionados muestran aro azul.
```
