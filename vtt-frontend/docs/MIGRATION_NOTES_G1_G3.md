# FASE G.1-G.3 — Backend Creature Compendium

## Archivos nuevos

```txt
src/models/CreatureTemplate.js
src/controllers/compendium.controller.js
src/routes/compendium.routes.js
```

## Archivo reemplazado

```txt
src/app.js
```

## Endpoint base

```txt
/api/campaigns/:campaignId/compendium
```

## Endpoints

```txt
GET    /api/campaigns/:campaignId/compendium
POST   /api/campaigns/:campaignId/compendium
PATCH  /api/campaigns/:campaignId/compendium/:creatureId
DELETE /api/campaigns/:campaignId/compendium/:creatureId
POST   /api/campaigns/:campaignId/compendium/:creatureId/spawn
```

## Spawn payload

```json
{
  "mapId": "MAP_ID",
  "col": 5,
  "row": 6,
  "encounterId": null,
  "visible": true
}
```

Si encounterId viene informado, el token se crea asociado a ese Encounter:

```txt
token.encounterId = encounter._id
token.visibilityGroup = encounter.name
token.isVisible = encounter.visible
```

## Nota

Esta fase todavía no emite eventos websocket al crear tokens desde compendium. El frontend podrá refrescar con emitMapSync(campaignId) después de hacer spawn, o podemos agregar emisión backend en una fase posterior si tenés un helper socket centralizado disponible.
