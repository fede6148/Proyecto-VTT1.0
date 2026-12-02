# FASE G.8 — Compendium + Encounter integration

## Archivos reemplazados

```txt
src/store/compendium.store.js
src/components/table/gm-panel/tools/CompendiumTool.jsx
src/canvas/GameCanvas.jsx
```

## Qué agrega

El Compendium ahora permite seleccionar un Encounter destino antes de crear tokens.

Flujo:

```txt
GM Panel → 📚 Compendium
  → seleccionar Encounter destino, opcional
  → Spawn centro o 🎯 Colocar
  → Token creado con encounterId
```

Si no seleccionás Encounter, el token se crea como NPC suelto del mapa.

## Comportamiento esperado

Cuando seleccionás un Encounter:

```txt
token.encounterId = encounter._id
token.visibilityGroup = encounter.name
token.isVisible = encounter.visible
```

Esto lo resuelve el backend en:

```txt
POST /api/campaigns/:campaignId/compendium/:creatureId/spawn
```

## Validación sugerida

1. Abrí una mesa como GM.
2. Creá un Encounter en el mapa actual.
3. Abrí 📚 Compendium.
4. Elegí el Encounter en "Encuentro destino".
5. Usá "Spawn centro".
6. Validá que el token aparece asociado al Encounter.
7. Activá/Ocultá el Encounter desde EncounterManager.
8. Validá que el token cambia visibilidad junto con el Encounter.
9. Probá también 🎯 Colocar y hacé click en el mapa.

## Nota

Esta fase no modifica backend. Depende de que ya esté aplicada G.1-G.3, donde el backend acepta `encounterId` en el payload de spawn.
