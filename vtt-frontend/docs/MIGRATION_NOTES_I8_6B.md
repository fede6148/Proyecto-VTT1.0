# FASE I.8.6B — Contador visual sobre grupo seleccionado

## Objetivo

Mostrar un contador flotante sobre el mapa cuando hay 2 o más tokens seleccionados.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/store/map.store.js
vtt-frontend/src/canvas/GameCanvas.jsx
vtt-frontend/src/canvas/hooks/useTokenDrag.js
```

## Comportamiento

```txt
✔ Si hay 2+ tokens seleccionados, aparece un contador sobre el grupo.
✔ Ejemplo: “3 seleccionados”.
✔ Se calcula usando el bounding box de todos los tokens seleccionados.
✔ No aparece durante box-select.
✔ No aparece durante drag grupal, porque en ese momento ya existe feedback de movimiento.
✔ No reemplaza la barra inferior de selección múltiple.
```

## Implementación

La lógica vive en `renderer.js`.

Se calcula:

```txt
selectedTokenIds -> tokens válidos -> bounding box -> centro superior -> badge
```

Se dibuja después de los tokens y antes de iluminación/fog, para que pertenezca al mapa
sin interferir con la UI HTML.

## Prueba esperada

```txt
1. Seleccionar 2 tokens.
2. Verificar que aparece “2 seleccionados” cerca del grupo.
3. Agregar un tercer token con Shift+click.
4. Verificar “3 seleccionados”.
5. Hacer box select: el contador no debería aparecer mientras se está dibujando la caja.
6. Arrastrar el grupo: durante el drag debería priorizarse el feedback de movimiento.
7. Soltar: vuelve el contador.
```
