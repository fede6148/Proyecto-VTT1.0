# FASE I.8.7B — Reordenar MAS... en secciones compactas

## Objetivo

Ordenar el menú MAS... de la barra de selección múltiple para que no sea una lista larga mezclada.

## Archivos reemplazados

```txt
vtt-frontend/src/components/table/panels/TokenSelectionActionBar.jsx
vtt-frontend/src/components/table/Toolbar.module.css
```

## Cambios

El menú queda dividido en secciones:

```txt
General
- Centrar grupo
- Limpiar selección

Combate
- Agregar a iniciativa
- Quitar de iniciativa

Visibilidad
- Ocultar seleccionados
- Mostrar seleccionados

Estados
- Botones compactos por condición
- Primera fila aplica
- Segunda fila quita

Peligro
- Eliminar seleccionados
```

## Estados

Para evitar que el menú sea demasiado largo, las condiciones ahora se muestran en una grilla compacta:

```txt
☠ ⬇ 💫 ⛓ 👻 ☣    aplicar
☠ ⬇ 💫 ⛓ 👻 ☣    quitar
```

Cada botón tiene `title`, por ejemplo:

```txt
Aplicar Muerto
Quitar Invisible
```

## No cambia

```txt
✔ No toca backend
✔ No toca sockets
✔ No cambia emitters
✔ No cambia lógica de selección
✔ Mantiene confirmación para eliminar
```

## Prueba esperada

```txt
1. Seleccionar 2+ tokens.
2. Abrir MAS...
3. Ver secciones General, Combate, Visibilidad, Estados y Peligro.
4. Probar Centrar grupo y Limpiar selección.
5. Si hay iniciativa activa, probar Agregar/Quitar iniciativa.
6. Probar Aplicar/Quitar condición desde la grilla.
7. Probar Ocultar/Mostrar como GM.
8. Probar Eliminar y confirmar que sigue pidiendo confirmación.
```
