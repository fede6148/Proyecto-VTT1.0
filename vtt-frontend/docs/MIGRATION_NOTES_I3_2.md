# FASE I.3.2 — Fix export emitInitiativeRollAll

Archivo reemplazado:

```txt
src/socket/emitters.js
```

Agrega:

```js
export const emitInitiativeRollAll = (campaignId, callback) =>
  emit('initiative:roll_missing', { campaignId }, callback);
```

`emitInitiativeRollAll` queda como alias compatible de `emitInitiativeRollMissing`.
