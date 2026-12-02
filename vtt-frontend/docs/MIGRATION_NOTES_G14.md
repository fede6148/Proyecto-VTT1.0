# FASE G.14 — Canvas principal identificado

## Archivos reemplazados

```txt
src/canvas/GameCanvas.jsx
src/components/table/gm-panel/tools/EncounterManager.jsx
```

## Qué cambia

`GameCanvas` ahora marca el canvas principal con:

```jsx
data-vtt-canvas="main"
```

`EncounterManager` deja de buscar:

```js
document.querySelector('canvas')
```

y pasa a buscar:

```js
document.querySelector('[data-vtt-canvas="main"]')
```

## Por qué

Esto evita errores futuros si agregamos otros canvas, por ejemplo:

```txt
- minimapa
- thumbnails de mapas
- preview de assets
- preview de tokens
- ruler preview
- editor de imágenes
```

## Impacto funcional

El spawn de criaturas desde EncounterManager sigue usando el centro visible de la cámara, pero ahora toma explícitamente el canvas principal de la mesa.
