# FASE I.8.7C — Cierre visual del contador de grupo seleccionado

## Objetivo

Pulir el contador visual de selección múltiple para que quede más integrado y no tape tokens.

## Archivos reemplazados

```txt
vtt-frontend/src/canvas/renderer.js
vtt-frontend/src/store/ui.store.js
```

## Cambios

### renderer.js

Se mejora `drawSelectedGroupCounter(...)`:

```txt
✔ Estilo más integrado con obsidian / blue / gold
✔ Badge tipo pill compacto
✔ Borde con gradiente azul → dorado
✔ Conector sutil hacia el grupo
✔ Si no hay espacio arriba del grupo, se dibuja debajo
✔ Evita salirse demasiado hacia la izquierda
✔ Mantiene tamaño discreto para no competir con “Turno”
```

### ui.store.js

Se incluye sin cambios funcionales.

No se agrega todavía una configuración para activar/desactivar el contador. Eso queda para la fase futura de configuración avanzada.

## Regla visual actual

```txt
1. Bloqueo: rojo
2. Turno actual: dorado animado
3. Token principal: dorado
4. Tokens secundarios: azul
5. Contador de grupo: badge discreto azul/dorado
```

## Prueba esperada

```txt
1. Seleccionar 2+ tokens en el centro del mapa.
2. El contador aparece arriba del grupo.

3. Seleccionar tokens cerca del borde superior.
4. El contador aparece debajo del grupo.

5. Seleccionar tokens cerca del borde izquierdo.
6. El contador no debería quedar cortado a la izquierda.

7. Activar iniciativa sobre uno de esos tokens.
8. El contador no debería competir visualmente con el highlight de turno.
```

## Pendiente para configuración avanzada

```txt
[ ] Mostrar contador de grupo seleccionado
[ ] Mostrar preview verde de movimiento válido
[ ] Duración de cámara suave
[ ] Auto-centrar turno
[ ] Invertir botones de mouse
```
