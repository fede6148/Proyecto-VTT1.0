# FASE G.12 — Compendium compacto + drag & drop al mapa

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/CompendiumTool.jsx
src/canvas/GameCanvas.jsx
```

## Cambios de UI

Se elimina del Compendium:

```txt
- Crear token en mapa activo
- Inputs Col / Row
- Botón Colocar
- Botón Spawn centro
```

La sección Plantillas queda compacta:

```txt
Icono | Nombre | metadata mínima | botones pequeños de editar/eliminar
```

## Drag & drop

Ahora cada plantilla del Compendium es arrastrable.

Flujo:

```txt
GM Panel → Compendium → arrastrar plantilla → soltar sobre el mapa
```

El token se crea en la celda donde se suelta.

## Encuentro destino

El selector de Encounter sigue arriba:

```txt
Encuentro destino → Sin encuentro / Encounter del mapa activo
```

Si hay un encounter seleccionado, el token nace asociado a ese encounter.

## Categorías preparadas

Se deja armado un switch de tipos de compendium:

```txt
NPC
Creatures
Monsters
Spells
Items
Magic Items
```

Por ahora todas usan el modelo backend actual `CreatureTemplate`, pero la UI ya queda preparada para convivir con otros tipos de entrada.

## Nota técnica

`GameCanvas` ahora acepta drops con:

```txt
application/x-vtt-compendium-creature
```

y mantiene el drop de imágenes de mapa como comportamiento existente.
