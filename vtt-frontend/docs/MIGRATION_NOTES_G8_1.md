# FASE G.8.1 — Shared map encounters fix

## Objetivo

Centralizar la asignación de encuentros para NPC/tokens usando siempre la lista real de Encounter del mapa activo.

## Archivos reemplazados

```txt
src/components/table/panels/TokenPanel.jsx
src/components/table/gm-panel/tools/NpcCreatePanel.jsx
src/components/table/gm-panel/tools/NpcManager.jsx
```

## Reglas implementadas

```txt
- Los encuentros se crean únicamente desde Tokens → Encuentros.
- TokenPanel no crea encuentros.
- NpcCreatePanel no crea encuentros.
- NpcManager no crea encuentros.
- Ya no se usan inputs libres ni datalist basados en visibilityGroup.
- La asignación usa select con encounters reales del activeMap.
- Al asignar encuentro:
  token.encounterId = encounter._id
  token.visibilityGroup = encounter.name
  token.isVisible = encounter.visible
- Al quitar encuentro:
  token.encounterId = null
  token.visibilityGroup = null
  token.isVisible = true
```

## Validación sugerida

```bash
grep -R "buildEncounters" src/components/table
grep -R "encounter.service" src/components/table
grep -R "datalist id=\".*encounter" src/components/table
```

Luego en UI:

```txt
1. Crear encuentro desde GM Panel → Tokens → Encuentros.
2. Click derecho token → Editar token → Encuentro.
3. Verificar que aparece solo la lista del mapa activo.
4. Asignar encuentro y guardar.
5. Cambiar de mapa y verificar que no aparecen encuentros del mapa anterior.
6. Probar NpcManager → cambiar encuentro desde select.
7. Probar NpcCreatePanel → crear NPC asignado a encuentro existente.
```
