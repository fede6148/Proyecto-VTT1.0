# FASE I.5.1 — Fix turnOrder null

## Problema detectado

MongoDB guardó:

```json
"turnOrder": [null, null, null, null, null, null, null]
```

cuando debería guardar IDs de combatientes/tokens.

## Causa

El modelo `InitiativeCombat` guarda correctamente `initPoolPlayers` e `initPoolNPC`, pero el armado de `turnOrder` usaba `entry.id` directamente. En algunos casos, por cómo Mongoose maneja subdocumentos sin `_id`, ese valor podía resolverse mal en runtime.

## Corrección

Se agrega helper seguro:

```js
const getEntryId = (entry = {}) => {
  const raw =
    entry.id ??
    entry.tokenId ??
    entry._id ??
    null;

  const id = toId(raw);

  return id || null;
};
```

Y `turnOrder` pasa a construirse así:

```js
combat.turnOrder = sorted
  .map(getEntryId)
  .filter(Boolean);
```

## Archivo reemplazado

```txt
vtt-backend/src/services/initiative.service.js
```

## Resultado esperado

Al iniciar un nuevo encuentro, Mongo debería guardar IDs reales:

```json
"turnOrder": [
  "6a21bdeec7a483cc34580956",
  "6a25fc11794bcdbecb1bdea4",
  "6a14ca819b6b3d529b2b6c97",
  "6a2b44bb1d28da2352e3bbae"
]
```

## Nota sobre players

La tirada propia de players queda para una fase posterior ligada a Character Sheets. Por ahora los players pueden quedar en `initPoolPlayers`, pero el flujo principal estable es GM/NPC.
