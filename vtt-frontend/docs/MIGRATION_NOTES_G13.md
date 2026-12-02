# FASE G.13 — Compendium con categorías protegidas

## Archivos reemplazados

```txt
src/components/table/gm-panel/tools/CompendiumTool.jsx
src/canvas/GameCanvas.jsx
```

## Objetivo

Dejar armado el Compendium como biblioteca general, no solo como lista de NPCs.

Categorías preparadas:

```txt
NPC
Creatures
Monsters
Spells
Items
Magic Items
```

## Regla de drag & drop

Por ahora solo estas categorías crean tokens en el mapa:

```txt
NPC
Creatures
Monsters
```

Estas categorías quedan visibles/preparadas, pero no se colocan como token todavía:

```txt
Spells
Items
Magic Items
```

## UI

Las entradas no colocables:

```txt
- aparecen con menor opacidad
- no tienen cursor de drag
- muestran indicador ⏳
- tienen tooltip indicando que son de uso futuro
```

## GameCanvas

El drop del Compendium ahora valida que el payload sea realmente una plantilla colocable antes de crear token.
