# FASE G.7 — Colocar criaturas del Compendium con click en mapa

## Archivos reemplazados

```txt
src/store/compendium.store.js
src/components/table/gm-panel/tools/CompendiumTool.jsx
src/canvas/GameCanvas.jsx
```

## Qué cambia

El Compendium ahora suma un modo de colocación:

```txt
GM Panel → 📚 Compendium → 🎯 Colocar → click en mapa
```

Al hacer click en el mapa, `GameCanvas` detecta:

```txt
activeTool === 'compendium:place'
```

y llama al store del Compendium para ejecutar:

```txt
POST /api/campaigns/:campaignId/compendium/:creatureId/spawn
```

El token se crea en la celda clickeada y después se ejecuta:

```txt
emitMapSync(campaignId)
```

## Notas

- El modo colocación queda activo para poder colocar varias copias de la misma criatura.
- Se puede cancelar desde el propio panel del Compendium.
- El botón viejo de spawn manual queda como `Spawn centro`, usando los campos `col/row`.
- `GameCanvas.jsx` ya usa la ruta nueva del panel de tokens:

```txt
@/components/table/panels/TokenPanel
```

## Validación sugerida

```bash
grep -R "compendium:place" src
grep -R "placementCreatureId" src
npm run dev
```

Flujo manual:

```txt
1. Crear criatura en Compendium.
2. Click en 🎯 Colocar.
3. Click en cualquier celda del mapa.
4. Verificar que aparece un token NPC.
5. Click en otra celda: debería crear otra copia.
6. Cancelar colocación.
```
