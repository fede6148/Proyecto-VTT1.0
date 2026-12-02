# FASE I.8.6D — Quitar preview verde de movimiento válido

## Objetivo

Ajustar el criterio visual de selección y movimiento:

```txt
✔ Token principal seleccionado: dorado
✔ Resto de tokens seleccionados: azul
✔ Turno actual: prioridad visual dorada animada
✔ Bloqueo / movimiento inválido: rojo
✔ Movimiento válido: sin preview verde por defecto
```

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/renderers/token.renderer.js
vtt-frontend/src/canvas/hooks/useTokenDrag.js
```

## Qué cambia

`token.renderer.js` ya no dibuja:

```txt
- relleno verde
- borde verde
- badge de “Movimiento grupal” para movimiento válido
```

Sólo dibuja feedback especial cuando:

```js
collisionPreview.valid === false
```

## Por qué

Si el movimiento es válido, el token simplemente se mueve.
El verde por defecto agregaba ruido visual sobre:

```txt
- selección principal dorada
- selección múltiple azul
- turno actual
- fog
- iluminación
- contador de grupo
```

## Configuración avanzada futura

Se deja como idea futura:

```txt
[ ] Mostrar preview verde de movimiento válido
```

Para eso se puede agregar una opción en configuración avanzada y condicionar el renderer con algo tipo:

```js
if (previewValid && uiState.showValidMovePreview) { ... }
```

## Prueba esperada

```txt
1. Seleccionar varios tokens.
2. Arrastrarlos a una zona libre.
3. No debería aparecer preview verde.
4. Los tokens mantienen aura/borde dorado o azul según corresponda.
5. Arrastrarlos fuera del mapa o sobre un token externo.
6. Debe aparecer feedback rojo de bloqueo.
```
